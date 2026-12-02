const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function diurnalPower(hour, weekend = false) {
  const hr = ((hour % 24) + 24) % 24;
  const base = 2.0 + 1.6 * Math.sin(((hr - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hr - 18) / 6) * Math.PI));
  return weekend ? base * 0.82 : base;
}

function generateSyntheticDataset(days = 30) {
  const rows = [];
  const today = new Date();

  for (let dayOffset = days - 1; dayOffset >= 0; dayOffset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - dayOffset);
    const weekend = date.getDay() === 0 || date.getDay() === 6;

    for (let hour = 0; hour < 24; hour += 1) {
      const power = Math.max(0.25, diurnalPower(hour, weekend) + (Math.random() - 0.5) * 0.35);
      const voltage = 228 + Math.random() * 6;
      rows.push({
        day: date.toISOString().slice(0, 10),
        hour,
        power: Number(power.toFixed(3)),
        volt: Number(voltage.toFixed(2)),
        curr: Number((power * 1000 / voltage).toFixed(2))
      });
    }
  }

  return rows;
}

const syntheticData = generateSyntheticDataset();
const csvData = [];
let manualRows = [];
let alerts = [];
let appliances = [
  { id: cryptoId(), name: 'Air conditioner', cat: 'hvac', watt: 1500, qty: 1, hrs: 8 },
  { id: cryptoId(), name: 'LED lights', cat: 'light', watt: 22, qty: 12, hrs: 6 },
  { id: cryptoId(), name: 'Desktop PC', cat: 'equip', watt: 240, qty: 2, hrs: 7 }
];

function cryptoId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizePowerSource(source) {
  if (source === 'manual') return manualRows;
  if (source === 'csv') return csvData;
  return syntheticData;
}

function summarizeRows(rows) {
  if (!rows.length) {
    return { peak: 0, avg: 0, total: 0, records: 0, days: 0 };
  }

  const total = rows.reduce((sum, row) => sum + Number(row.power || 0), 0);
  const peak = rows.reduce((max, row) => Math.max(max, Number(row.power || 0)), 0);
  const avg = total / rows.length;

  return {
    peak: Number(peak.toFixed(2)),
    avg: Number(avg.toFixed(2)),
    total: Number(total.toFixed(2)),
    records: rows.length,
    days: [...new Set(rows.map((row) => row.day))].length
  };
}

function getBreakdownByCategory(rows) {
  const categoryMap = { hvac: 0, light: 0, plug: 0, equip: 0 };
  rows.forEach((row) => {
    const category = row.category || 'equip';
    if (categoryMap[category] !== undefined) {
      categoryMap[category] += Number(row.power || 0);
    }
  });
  return categoryMap;
}

app.get('/api/overview', (req, res) => {
  const summary = summarizeRows(syntheticData);
  res.json({
    status: 'ok',
    dataset: {
      synthetic: summary,
      csv: summarizeRows(csvData),
      manual: summarizeRows(manualRows)
    },
    generatedAt: new Date().toISOString(),
    totalRecords: syntheticData.length,
    source: 'synthetic'
  });
});

app.get('/api/dataset', (req, res) => {
  const source = req.query.source || 'synthetic';
  const rows = normalizePowerSource(source);
  res.json({
    source,
    rows,
    summary: summarizeRows(rows)
  });
});

app.get('/api/manual-readings', (req, res) => {
  res.json({ rows: manualRows });
});

app.post('/api/manual-reading', (req, res) => {
  const { day, hour, power, volt = 230 } = req.body || {};
  if (!day || Number.isNaN(Number(hour)) || Number.isNaN(Number(power))) {
    return res.status(400).json({ error: 'Day, hour and power are required.' });
  }

  const newRow = {
    day,
    hour: Number(hour),
    power: Number(power),
    volt: Number(volt),
    curr: Number((Number(power) * 1000 / Number(volt || 230)).toFixed(2))
  };

  manualRows.push(newRow);
  res.status(201).json({ message: 'Reading added successfully', row: newRow, total: manualRows.length });
});

app.get('/api/appliances', (req, res) => {
  res.json({ appliances });
});

app.post('/api/appliances', (req, res) => {
  const { name, cat, watt, qty = 1, hrs } = req.body || {};
  if (!name || !cat || !watt || !hrs) {
    return res.status(400).json({ error: 'Name, category, watts and hours are required.' });
  }

  const item = {
    id: cryptoId(),
    name,
    cat,
    watt: Number(watt),
    qty: Number(qty),
    hrs: Number(hrs)
  };

  appliances.push(item);
  res.status(201).json({ message: 'Appliance added successfully', item });
});

app.delete('/api/appliances/:id', (req, res) => {
  appliances = appliances.filter((item) => item.id !== req.params.id);
  res.json({ success: true, appliances });
});

app.get('/api/forecast', (req, res) => {
  const source = req.query.source || 'synthetic';
  const rows = normalizePowerSource(source);
  const values = rows.slice(-16).map((row) => Number(row.power || 0));

  const n = values.length;
  if (n < 2) {
    return res.json({ labels: [], observed: [], forecast: [] });
  }

  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;

  for (let i = 0; i < n; i += 1) {
    sx += i;
    sy += values[i];
    sxy += i * values[i];
    sxx += i * i;
  }

  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
  const intercept = (sy - slope * sx) / n;

  const forecast = Array.from({ length: 8 }, (_, index) => {
    const projectedValue = intercept + slope * (n + index);
    return Number(Math.max(0.1, projectedValue).toFixed(2));
  });

  const labels = Array.from({ length: values.length + forecast.length }, (_, index) => {
    if (index < values.length) {
      return `T-${values.length - index}`;
    }
    return `T+${index - values.length + 1}`;
  });

  const observed = [...values];
  const series = [...values, ...Array(forecast.length).fill(null)];
  const combinedForecast = [...Array(values.length - 1).fill(null), values[values.length - 1], ...forecast];

  res.json({
    labels,
    observed,
    forecast,
    fullSeries: series,
    fullForecast: combinedForecast,
    source
  });
});

app.get('/api/alerts', (req, res) => {
  res.json({ alerts });
});

app.post('/api/alerts', (req, res) => {
  const { severity = 'warn', label, power } = req.body || {};
  if (!label) {
    return res.status(400).json({ error: 'Alert label is required.' });
  }

  const event = {
    time: new Date().toLocaleString(),
    severity,
    label,
    power: Number(power || 0)
  };

  alerts.unshift(event);
  alerts = alerts.slice(0, 60);
  res.status(201).json({ message: 'Alert created', event });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Volt Ledger server running at http://localhost:${PORT}`);
});
