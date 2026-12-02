import { state, fetchJson, buildSyntheticDataset, activeDataset, getDayRows, getStats, applianceDailyKwh } from './data.js';
import { setText, setHtml, updateAlertList, updateRecommendations, emptyState } from './ui.js';
import { formatNumber, downloadCsv } from './utils.js';

const root = document.documentElement;
const themeToggle = document.getElementById('themeToggle');
const threshInput = document.getElementById('threshInput');
const liveStatusText = document.getElementById('liveStatusText');
const livePulse = document.getElementById('livePulse');
const daySel = document.getElementById('daySel');

state.syntheticRows = buildSyntheticDataset();
state.threshold = Number(threshInput.value) || 3.6;

function setTheme(value) {
  root.setAttribute('data-theme', value);
  try {
    localStorage.setItem('volt-ledger-theme', value);
  } catch (error) {
    // ignore localStorage errors
  }
}

try {
  const savedTheme = localStorage.getItem('volt-ledger-theme');
  if (savedTheme) {
    setTheme(savedTheme);
  }
} catch (error) {
  // ignore localStorage errors
}

themeToggle.addEventListener('click', () => {
  const current = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  setTheme(current);
});

function renderLiveMetrics() {
  setText('powerNow', `${formatNumber(state.livePower, 2)}<span>kW</span>`);
  setText('voltNow', `${formatNumber(state.liveVoltage, 0)} V`);
  setText('currNow', `${formatNumber(state.liveCurrent, 1)} A`);
  setText('energyNow', `${formatNumber(state.energyToday, 2)} kWh`);
  setText('manualCount', `${state.manualRows.length} logged reading${state.manualRows.length === 1 ? '' : 's'}`);
}

function buildHistoryChart() {
  const ctx = document.getElementById('historyChart').getContext('2d');
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Power (kW)',
        data: [],
        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--teal').trim(),
        backgroundColor: 'rgba(15, 110, 99, 0.15)',
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { display: false } },
        y: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--line').trim() }, title: { display: true, text: 'kW', color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() } }
      }
    }
  });
}

function buildBreakdownChart() {
  const ctx = document.getElementById('breakdownChart').getContext('2d');
  return new Chart(ctx, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [
        { label: 'HVAC', data: [], backgroundColor: '#0F6E63', stack: 's' },
        { label: 'Lighting', data: [], backgroundColor: '#C97A1F', stack: 's' },
        { label: 'Plug loads', data: [], backgroundColor: '#4C6167', stack: 's' },
        { label: 'Equipment', data: [], backgroundColor: '#8FB8C7', stack: 's' }
      ]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { display: false } },
        y: { stacked: true, ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--line').trim() }, title: { display: true, text: 'kWh', color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() } }
      }
    }
  });
}

function buildLiveChart() {
  const ctx = document.getElementById('liveChart').getContext('2d');
  const data = Array.from({ length: 40 }, (_, index) => {
    const hour = index % 24;
    const base = 2.0 + 1.6 * Math.sin(((hour - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hour - 18) / 6) * Math.PI));
    return Math.max(0.3, base + (Math.random() - 0.5) * 0.4);
  });

  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map((_, idx) => idx),
      datasets: [
        { label: 'Power (kW)', data, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--teal').trim(), backgroundColor: 'transparent', tension: 0.3, pointRadius: 0, borderWidth: 2 },
        { label: 'Manual readings', data: new Array(data.length).fill(null), borderColor: 'transparent', backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--amber').trim(), pointRadius: 5, pointStyle: 'circle', showLine: false }
      ]
    },
    options: {
      animation: { duration: 250 },
      plugins: { legend: { display: false } },
      scales: {
        x: { display: false },
        y: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--line').trim() }, title: { display: true, text: 'kW', color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() } }
      }
    }
  });
}

function buildForecastChart() {
  const ctx = document.getElementById('forecastChart').getContext('2d');
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Observed', data: [], borderColor: getComputedStyle(document.documentElement).getPropertyValue('--teal').trim(), pointRadius: 0, borderWidth: 2, tension: 0.3 },
        { label: 'Forecast', data: [], borderColor: getComputedStyle(document.documentElement).getPropertyValue('--amber').trim(), borderDash: [5, 4], pointRadius: 0, borderWidth: 2, tension: 0.3 }
      ]
    },
    options: {
      plugins: { legend: { labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() } } },
      scales: {
        x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim(), maxRotation: 0, autoSkip: true }, grid: { display: false } },
        y: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() }, grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--line').trim() }, title: { display: true, text: 'kW', color: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() } }
      }
    }
  });
}

const historyChart = buildHistoryChart();
const breakdownChart = buildBreakdownChart();
const liveChart = buildLiveChart();
const forecastChart = buildForecastChart();

function refreshDatasetSelector() {
  const rows = activeDataset();
  const days = [...new Set(rows.map((row) => row.day))].sort();
  daySel.innerHTML = '';
  if (!days.length) {
    daySel.innerHTML = '<option>No data yet</option>';
    return;
  }
  days.forEach((day, index) => {
    const option = document.createElement('option');
    option.value = day;
    option.textContent = day + (index === days.length - 1 ? ' (latest)' : '');
    daySel.appendChild(option);
  });
  daySel.value = days[days.length - 1];
  state.currentDay = days[days.length - 1];
}

function renderHistoryStats() {
  const rows = activeDataset();
  const dayRows = getDayRows(state.currentDay || daySel.value, rows);
  const labels = dayRows.map((row) => `${String(row.hour).padStart(2, '0')}:00`);
  const powers = dayRows.map((row) => Number(row.power));
  historyChart.data.labels = labels;
  historyChart.data.datasets[0].data = powers;
  historyChart.update();

  const stats = getStats(dayRows);
  const datasetAvg = getStats(rows).avg;
  setText('statPeak', formatNumber(stats.peak, 2));
  setText('statAvg', formatNumber(stats.avg, 2));
  setText('statTotal', formatNumber(stats.total, 1));
  setText('statVsAvg', `${datasetAvg ? ((stats.avg - datasetAvg) / datasetAvg * 100 >= 0 ? '+' : '') : ''}${formatNumber(datasetAvg ? ((stats.avg - datasetAvg) / datasetAvg * 100) : 0, 1)}%`);
  setText('dataCount', `${rows.length} records`);
}

function renderBreakdown() {
  const rows = activeDataset();
  const dayRows = getDayRows(state.currentDay || daySel.value, rows);

  if (state.appliances.length) {
    const byCat = { hvac: 0, light: 0, plug: 0, equip: 0 };
    state.appliances.forEach((item) => {
      byCat[item.cat] += applianceDailyKwh(item);
    });

    const labels = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
    const base = { hvac: 2.0 + 1.6 * Math.sin(((0 - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((0 - 18) / 6) * Math.PI)), light: 1.0, plug: 1.2, equip: 0.8 };
    breakdownChart.data.labels = labels;
    ['hvac', 'light', 'plug', 'equip'].forEach((cat, index) => {
      breakdownChart.data.datasets[index].data = labels.map((_, hour) => {
        const frac = (2.0 + 1.6 * Math.sin(((hour - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hour - 18) / 6) * Math.PI))) / (2.0 + 1.6 + 1.1);
        return Number((byCat[cat] * frac * 2.2).toFixed(3));
      });
    });
    breakdownChart.update();
    return;
  }

  if (dayRows.length) {
    const hvacShare = 0.4;
    const lightShare = 0.13;
    const plugShare = 0.23;
    breakdownChart.data.labels = dayRows.map((row) => `${String(row.hour).padStart(2, '0')}:00`);
    breakdownChart.data.datasets[0].data = dayRows.map((row) => Number((row.power * hvacShare).toFixed(2)));
    breakdownChart.data.datasets[1].data = dayRows.map((row) => Number((row.power * lightShare).toFixed(2)));
    breakdownChart.data.datasets[2].data = dayRows.map((row) => Number((row.power * plugShare).toFixed(2)));
    breakdownChart.data.datasets[3].data = dayRows.map((row) => Number((row.power * (1 - hvacShare - lightShare - plugShare)).toFixed(2)));
    breakdownChart.update();
  }
}

async function refreshDataset() {
  const rows = activeDataset();
  refreshDatasetSelector();
  renderHistoryStats();
  renderBreakdown();
  renderBill();
  updateForecast();
  updateRecommendations(getRecommendations());
  setText('dataCount', `${rows.length} records`);
}

function updateForecast() {
  const rows = activeDataset();
  const values = rows.slice(-16).map((row) => Number(row.power || 0));

  if (values.length >= 2) {
    let sx = 0;
    let sy = 0;
    let sxy = 0;
    let sxx = 0;
    for (let i = 0; i < values.length; i += 1) {
      sx += i;
      sy += values[i];
      sxy += i * values[i];
      sxx += i * i;
    }
    const n = values.length;
    const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
    const intercept = (sy - slope * sx) / n;
    const forecast = Array.from({ length: 8 }, (_, index) => Number(Math.max(0.1, intercept + slope * (n + index)).toFixed(2)));
    const labels = Array.from({ length: values.length + forecast.length }, (_, index) => {
      if (index < values.length) return `T-${values.length - index}`;
      return `T+${index - values.length + 1}`;
    });
    forecastChart.data.labels = labels;
    forecastChart.data.datasets[0].data = [...values, ...Array(forecast.length).fill(null)];
    forecastChart.data.datasets[1].data = [...Array(values.length - 1).fill(null), values[values.length - 1], ...forecast];
    document.getElementById('forecastDesc').textContent = 'A linear trend fitted to your last ' + values.length + ' readings has been projected 8 steps ahead.';
    forecastChart.update();
    return;
  }

  const simulated = Array.from({ length: 20 }, (_, index) => {
    const hour = index + 1;
    const base = 2.0 + 1.6 * Math.sin(((hour - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hour - 18) / 6) * Math.PI));
    return Number(Math.max(0.2, base * 0.7).toFixed(2));
  });
  const labels = simulated.map((_, index) => `T-${simulated.length - index}`);
  const future = Array.from({ length: 8 }, (_, index) => Number((simulated[simulated.length - 1] * (1 + (index + 1) * 0.05)).toFixed(2)));
  forecastChart.data.labels = [...labels, ...future.map((_, index) => `T+${index + 1}`)];
  forecastChart.data.datasets[0].data = [...simulated, ...Array(future.length).fill(null)];
  forecastChart.data.datasets[1].data = [...Array(simulated.length - 1).fill(null), simulated[simulated.length - 1], ...future];
  document.getElementById('forecastDesc').textContent = 'Illustrative forecast based on the simulated load curve. Add more readings to replace this with your own trend.';
  forecastChart.update();
}

function getRecommendations() {
  const items = [];
  if (state.livePower > state.threshold) {
    items.push({ m: 'crit', h: 'Peak load detected', t: 'Current demand is above your threshold of ' + state.threshold + ' kW. Schedule non-essential demand later.' });
  } else if (state.livePower > state.threshold * 0.75) {
    items.push({ m: 'warn', h: 'Approaching peak band', t: 'Your load is nearing the alert threshold. Consider shifting flexible loads now.' });
  } else {
    items.push({ m: 'ok', h: 'Load within normal range', t: 'Current consumption sits comfortably within the typical range for this hour.' });
  }

  if (state.appliances.length) {
    const totalDaily = state.appliances.reduce((sum, item) => sum + applianceDailyKwh(item), 0);
    const hvacDaily = state.appliances.filter((item) => item.cat === 'hvac').reduce((sum, item) => sum + applianceDailyKwh(item), 0);
    const hvacShare = totalDaily ? (hvacDaily / totalDaily) * 100 : 0;
    items.push({ m: hvacShare > 45 ? 'warn' : 'ok', h: 'HVAC share of load', t: 'HVAC accounts for about ' + formatNumber(hvacShare, 0) + '% of the active appliance model.' });
  } else {
    items.push({ m: 'ok', h: 'HVAC share of load', t: 'Add appliances to replace the synthetic HVAC estimate with a measured breakdown.' });
  }

  items.push({ m: 'warn', h: 'Forecast-informed scheduling', t: 'Use the forecast trend to pre-cool or shift flexible loads before the next rise in demand.' });
  return items;
}

function renderBill() {
  const currentRows = activeDataset();
  const selectedRows = getDayRows(state.currentDay || daySel.value, currentRows);
  const rateMode = document.getElementById('rateMode').value;
  const monthlyEnergy = state.appliances.length
    ? state.appliances.reduce((sum, item) => sum + applianceDailyKwh(item), 0) * 30
    : (selectedRows.reduce((sum, row) => sum + Number(row.power || 0), 0) || 0) * 30;

  document.getElementById('billingSrc').textContent = state.appliances.length
    ? `Using your appliance model (${state.appliances.length} item${state.appliances.length === 1 ? '' : 's'}) × 30 days.`
    : `Using the selected day (${state.currentDay || daySel.value}) from the ${state.activeSource} dataset.`;

  document.getElementById('billEnergy').textContent = `${formatNumber(monthlyEnergy, 0)} kWh`;

  if (rateMode === 'flat') {
    const rate = Number(document.getElementById('flatRate').value) || 7.5;
    const total = monthlyEnergy * rate;
    document.getElementById('slabBreakdown').innerHTML = `<div class="slab-row"><span>${formatNumber(monthlyEnergy, 0)} kWh × ₹${formatNumber(rate, 2)}</span><span>₹${formatNumber(total, 0)}</span></div>`;
    document.getElementById('billTotal').textContent = `₹${formatNumber(total, 0)}`;
    return;
  }

  const tiers = [
    { max: 100, rate: 4.15 },
    { max: 200, rate: 5.6 },
    { max: 300, rate: 7.1 },
    { max: Infinity, rate: 8.2 }
  ];

  let remaining = monthlyEnergy;
  let total = 0;
  const lines = [];

  tiers.forEach((tier) => {
    const units = Math.min(remaining, tier.max === Infinity ? remaining : tier.max - (tier.max === 100 ? 0 : tiers[tiers.indexOf(tier) - 1]?.max || 0));
    const cost = units * tier.rate;
    if (units > 0) {
      lines.push({ label: tier.max === Infinity ? 'Above 300 units' : `${tier.max === 100 ? '0–100' : `${(tier.max - 99)}–${tier.max}`} units`, units, cost });
      total += cost;
    }
    remaining -= units;
  });

  const breakdown = lines.map((line) => `<div class="slab-row"><span>${line.label} (${formatNumber(line.units, 0)} kWh)</span><span>₹${formatNumber(line.cost, 0)}</span></div>`).join('');
  document.getElementById('slabBreakdown').innerHTML = breakdown;
  document.getElementById('billTotal').textContent = `₹${formatNumber(total, 0)}`;
}

function renderAppliances() {
  const tbody = document.getElementById('applianceTable');
  if (!tbody) return;

  if (!state.appliances.length) {
    tbody.innerHTML = emptyState('No appliances added yet — using the synthetic default breakdown.', 7);
  } else {
    tbody.innerHTML = state.appliances.map((item, index) => {
      const totalKwh = applianceDailyKwh(item);
      const labels = { hvac: 'HVAC', light: 'Lighting', plug: 'Plug load', equip: 'Equipment' };
      return `
        <tr>
          <td>${item.name}</td>
          <td>${labels[item.cat] || item.cat}</td>
          <td class="num">${formatNumber(item.watt, 0)}</td>
          <td class="num">${formatNumber(item.qty, 0)}</td>
          <td class="num">${formatNumber(item.hrs, 1)}</td>
          <td class="num">${formatNumber(totalKwh, 2)}</td>
          <td><button class="del" data-index="${index}" type="button">Remove</button></td>
        </tr>
      `;
    }).join('');
  }

  const statsEl = document.getElementById('applianceStats');
  if (!statsEl) return;
  const totalDaily = state.appliances.reduce((sum, item) => sum + applianceDailyKwh(item), 0);
  const hvacTotal = state.appliances.filter((item) => item.cat === 'hvac').reduce((sum, item) => sum + applianceDailyKwh(item), 0);
  const hvacShare = totalDaily ? (hvacTotal / totalDaily) * 100 : 0;
  statsEl.innerHTML = `
    <div class="stat"><b>${state.appliances.length}</b><span>Appliances</span></div>
    <div class="stat"><b>${formatNumber(totalDaily, 2)}</b><span>kWh / day</span></div>
    <div class="stat"><b>${formatNumber(totalDaily * 30, 0)}</b><span>kWh / month (est.)</span></div>
    <div class="stat"><b>${formatNumber(hvacShare, 0)}%</b><span>HVAC share</span></div>
  `;
}

function renderManualEntries() {
  const tbody = document.getElementById('manualTable');
  if (!tbody) return;

  if (!state.manualRows.length) {
    tbody.innerHTML = emptyState('No manual readings logged yet.', 4);
    return;
  }

  tbody.innerHTML = [...state.manualRows].reverse().map((row, index) => {
    const realIndex = state.manualRows.length - 1 - index;
    return `
      <tr>
        <td>${row.day}</td>
        <td>${row.hour}</td>
        <td class="num">${formatNumber(row.power, 2)}</td>
        <td><button class="del" data-index="${realIndex}" type="button">Remove</button></td>
      </tr>
    `;
  }).join('');
}

async function loadInitialData() {
  try {
    const data = await fetchJson('/api/overview');
    state.syntheticRows = buildSyntheticDataset();
    state.threshold = Number(threshInput.value) || 3.6;
    refreshDataset();
  } catch (error) {
    console.error('Unable to load overview', error);
    state.syntheticRows = buildSyntheticDataset();
    refreshDataset();
  }
}

function attachApplianceEvents() {
  document.getElementById('apAddBtn').addEventListener('click', () => {
    const name = document.getElementById('apName').value.trim() || 'Appliance';
    const cat = document.getElementById('apCat').value;
    const watt = Number(document.getElementById('apWatt').value);
    const qty = Number(document.getElementById('apQty').value) || 1;
    const hrs = Number(document.getElementById('apHrs').value);
    if (!watt || !hrs) return;

    state.appliances.push({ name, cat, watt, qty, hrs });
    document.getElementById('apName').value = '';
    document.getElementById('apWatt').value = '';
    document.getElementById('apHrs').value = '';
    document.getElementById('apQty').value = '1';
    renderAppliances();
    renderBreakdown();
    renderBill();
    updateRecommendations(getRecommendations());
  });

  document.body.addEventListener('click', (event) => {
    const delBtn = event.target.closest('.del');
    if (!delBtn) return;
    const index = Number(delBtn.dataset.index);
    if (Number.isNaN(index)) return;

    if (event.target.closest('#applianceTable .del')) {
      state.appliances.splice(index, 1);
      renderAppliances();
      renderBreakdown();
      renderBill();
      updateRecommendations(getRecommendations());
      return;
    }

    if (event.target.closest('#manualTable .del')) {
      state.manualRows.splice(index, 1);
      renderManualEntries();
      refreshDataset();
    }
  });
}

function addManualEntry() {
  const day = document.getElementById('hDate').value;
  const hour = Number(document.getElementById('hHour').value);
  const power = Number(document.getElementById('hPower').value);
  if (!day || Number.isNaN(hour) || hour < 0 || hour > 23 || Number.isNaN(power)) return;

  state.manualRows.push({ day, hour, power, volt: 230, curr: power * 1000 / 230 });
  localStorage.setItem('volt-ledger-manual', JSON.stringify(state.manualRows));
  renderManualEntries();
  refreshDataset();
  document.getElementById('hHour').value = '';
  document.getElementById('hPower').value = '';
  document.getElementById('hDate').value = '';
}

function attachDatasetEvents() {
  document.querySelectorAll('.src-tab').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.src-tab').forEach((item) => item.classList.remove('active'));
      document.querySelectorAll('.source-panel').forEach((panel) => panel.classList.remove('show'));
      button.classList.add('active');
      const source = button.dataset.src;
      state.activeSource = source;
      document.getElementById(`panel-${source}`).classList.add('show');
      refreshDataset();
    });
  });

  document.getElementById('hAddBtn').addEventListener('click', addManualEntry);

  document.getElementById('csvUpload').addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const text = loadEvent.target.result;
        const lines = text.split(/\r?\n/).filter((line) => line.trim().length);
        const header = lines[0].split(',').map((column) => column.trim().toLowerCase());
        const dateIndex = header.indexOf('date');
        const hourIndex = header.indexOf('hour');
        const powerIndex = header.indexOf('power_kw');
        if (dateIndex < 0 || hourIndex < 0 || powerIndex < 0) throw new Error('CSV needs date, hour, power_kW columns.');
        const rows = [];
        for (let i = 1; i < lines.length; i += 1) {
          const columns = lines[i].split(',');
          const day = columns[dateIndex]?.trim();
          const hour = Number(columns[hourIndex]);
          const power = Number(columns[powerIndex]);
          if (!day || Number.isNaN(hour) || Number.isNaN(power)) continue;
          rows.push({ day, hour: Number(hour), power: Number(power), volt: Number(columns[header.indexOf('voltage_v')] || 230), curr: Number(columns[header.indexOf('current_a')] || (power * 1000 / 230)) });
        }
        state.csvRows = rows;
        state.activeSource = 'csv';
        refreshDataset();
        document.getElementById('csvErr').textContent = '';
      } catch (error) {
        document.getElementById('csvErr').textContent = 'Could not parse that file: ' + error.message;
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('rateMode').addEventListener('change', () => {
    document.getElementById('flatWrap').style.display = document.getElementById('rateMode').value === 'flat' ? 'flex' : 'none';
    renderBill();
  });
  document.getElementById('flatRate').addEventListener('input', renderBill);

  document.getElementById('exportCsv').addEventListener('click', () => {
    const rows = getDayRows(daySel.value, activeDataset());
    const csv = ['date,hour,power_kW,voltage_V,current_A', ...rows.map((row) => [row.day, row.hour, row.power.toFixed(3), (row.volt || 230).toFixed(2), (row.curr || row.power * 1000 / 230).toFixed(2)].join(','))].join('\n');
    downloadCsv(`volt-ledger_${daySel.value}.csv`, csv);
  });

  document.getElementById('exportAll').addEventListener('click', () => {
    const csv = ['date,hour,power_kW,voltage_V,current_A', ...activeDataset().map((row) => [row.day, row.hour, row.power.toFixed(3), (row.volt || 230).toFixed(2), (row.curr || row.power * 1000 / 230).toFixed(2)].join(','))].join('\n');
    downloadCsv('volt-ledger_dataset.csv', csv);
  });

  document.getElementById('exportAlerts').addEventListener('click', () => {
    const csv = ['time,severity,event,power_kW', ...state.alerts.map((alert) => [alert.time, alert.severity, '"' + alert.label + '"', Number(alert.power || 0).toFixed(2)].join(','))].join('\n');
    downloadCsv('volt-ledger_alerts.csv', csv);
  });

  document.getElementById('refreshForecast').addEventListener('click', updateForecast);
  document.getElementById('threshInput').addEventListener('input', () => {
    state.threshold = Number(threshInput.value) || 3.6;
    updateRecommendations(getRecommendations());
  });

  daySel.addEventListener('change', () => {
    state.currentDay = daySel.value;
    renderHistoryStats();
    renderBreakdown();
    renderBill();
  });
}

function initialAlerts() {
  state.alerts = [
    { time: '2024-01-01 08:00', severity: 'warn', label: 'Historical peak at 08:00', power: 4.2 },
    { time: '2024-01-01 17:00', severity: 'warn', label: 'Evening demand rise', power: 3.9 }
  ];
  updateAlertList(state.alerts);
}

function setupLiveStream() {
  const streamData = [];
  for (let i = 0; i < 40; i += 1) {
    const hour = i % 24;
    const base = 2.0 + 1.6 * Math.sin(((hour - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hour - 18) / 6) * Math.PI));
    streamData.push(Math.max(0.3, base + (Math.random() - 0.5) * 0.4));
  }

  let shiftBoost = 0;
  let timer = null;
  const tick = () => {
    if (!state.running || state.manualMode) return;

    const next = streamData.shift();
    const base = 2.0 + 1.6 * Math.sin((((Date.now() / 1000 / 60 / 60) % 24) - 6) / 24 * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin((((Date.now() / 1000 / 60 / 60) % 24) - 18) / 6 * Math.PI));
    const power = Math.max(0.25, base + (Math.random() - 0.5) * 0.4 + shiftBoost);
    state.livePower = Number(power.toFixed(2));
    state.liveVoltage = Number((228 + Math.random() * 6).toFixed(2));
    state.liveCurrent = Number((state.livePower * 1000 / state.liveVoltage).toFixed(2));
    state.energyToday += state.livePower * (2 / 3600);
    streamData.push(power);
    liveChart.data.datasets[0].data = streamData;
    liveChart.data.datasets[1].data = liveChart.data.datasets[1].data.slice(1);
    liveChart.data.datasets[1].data.push(null);
    liveChart.update();

    renderLiveMetrics();
    updateRecommendations(getRecommendations());
    if (state.livePower > state.threshold) {
      state.alerts.unshift({ time: new Date().toLocaleString(), severity: 'crit', label: 'Live threshold exceeded', power: state.livePower });
      state.alerts = state.alerts.slice(0, 60);
      updateAlertList(state.alerts);
    }
    shiftBoost *= 0.9;
  };

  timer = setInterval(tick, 2500);

  document.getElementById('pauseBtn').addEventListener('click', () => {
    state.running = !state.running;
    document.getElementById('pauseBtn').textContent = state.running ? 'Pause stream' : 'Resume stream';
  });

  document.getElementById('loadShift').addEventListener('click', () => {
    shiftBoost = -1.2;
  });

  document.getElementById('speedSel').addEventListener('change', (event) => {
    clearInterval(timer);
    timer = setInterval(tick, Number(event.target.value));
  });

  document.getElementById('modeSimBtn').addEventListener('click', () => {
    state.manualMode = false;
    document.getElementById('manualEntry').classList.remove('show');
    document.getElementById('modeSimBtn').classList.add('active');
    document.getElementById('modeManualBtn').classList.remove('active');
    liveStatusText.textContent = 'Live (simulated)';
    livePulse.style.background = getComputedStyle(document.documentElement).getPropertyValue('--teal').trim();
  });

  document.getElementById('modeManualBtn').addEventListener('click', () => {
    state.manualMode = true;
    document.getElementById('manualEntry').classList.add('show');
    document.getElementById('modeManualBtn').classList.add('active');
    document.getElementById('modeSimBtn').classList.remove('active');
    liveStatusText.textContent = 'Manual entry mode';
    livePulse.style.background = getComputedStyle(document.documentElement).getPropertyValue('--amber').trim();
  });

  document.getElementById('mLogBtn').addEventListener('click', () => {
    const power = Number(document.getElementById('mPower').value);
    const voltage = Number(document.getElementById('mVolt').value) || 230;
    if (Number.isNaN(power)) return;

    state.livePower = Number(power.toFixed(2));
    state.liveVoltage = Number(voltage.toFixed(2));
    state.liveCurrent = Number((state.livePower * 1000 / state.liveVoltage).toFixed(2));
    state.energyToday += state.livePower * (2 / 3600);
    liveChart.data.datasets[0].data = [...liveChart.data.datasets[0].data.slice(1), state.livePower];
    liveChart.data.datasets[1].data = [...liveChart.data.datasets[1].data.slice(1), state.livePower];
    liveChart.update();
    renderLiveMetrics();
    updateRecommendations(getRecommendations());
    state.manualRows.push({ day: new Date().toISOString().slice(0, 10), hour: new Date().getHours(), power: state.livePower, volt: state.liveVoltage, curr: state.liveCurrent });
    localStorage.setItem('volt-ledger-manual', JSON.stringify(state.manualRows));
    renderManualEntries();
    refreshDataset();
    document.getElementById('mPower').value = '';
    document.getElementById('mVolt').value = '';
  });

  renderLiveMetrics();
  updateRecommendations(getRecommendations());
}

function renderArchitecture() {
  const svgNS = 'http://www.w3.org/2000/svg';
  const g = document.getElementById('archNodes');
  const nodes = [
    ['Sensors /\nSimulator', 30],
    ['Preprocessing', 215],
    ['Cloud Storage', 400],
    ['ML / LSTM\nAnalytics', 585],
    ['Dashboard +\nRecommendations', 770]
  ];

  nodes.forEach((node, index) => {
    const x = node[1];
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', x);
    rect.setAttribute('y', 70);
    rect.setAttribute('width', 150);
    rect.setAttribute('height', 54);
    rect.setAttribute('rx', 10);
    rect.setAttribute('fill', index === 4 ? getComputedStyle(document.documentElement).getPropertyValue('--teal').trim() : 'var(--surface)');
    rect.setAttribute('stroke', 'var(--line)');
    g.appendChild(rect);

    node[0].split('\n').forEach((line, lineIndex) => {
      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('x', x + 75);
      text.setAttribute('y', 95 + lineIndex * 16);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', index === 4 ? 'var(--surface)' : 'var(--ink)');
      text.textContent = line;
      g.appendChild(text);
    });

    if (index < nodes.length - 1) {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', x + 150);
      line.setAttribute('y1', 97);
      line.setAttribute('x2', nodes[index + 1][1] - 4);
      line.setAttribute('y2', 97);
      line.setAttribute('stroke', 'var(--ink-soft)');
      line.setAttribute('marker-end', 'url(#arrow)');
      g.appendChild(line);
    }
  });
}

function renderModelComparison() {
  const rows = [
    ['Linear Regression', 0.62, 0.81, 0.71],
    ['Decision Tree', 0.55, 0.74, 0.76],
    ['Random Forest', 0.41, 0.58, 0.85],
    ['Support Vector Regression', 0.49, 0.66, 0.79],
    ['XGBoost-style Gradient Boosting', 0.37, 0.52, 0.88],
    ['LSTM (proposed)', 0.31, 0.46, 0.91]
  ];
  document.getElementById('modelTable').innerHTML = rows.map((row, index) => `
    <tr class="${index === rows.length - 1 ? 'best' : ''}">
      <td>${row[0]}</td>
      <td class="num">${Number(row[1]).toFixed(2)}</td>
      <td class="num">${Number(row[2]).toFixed(2)}</td>
      <td class="num">${Number(row[3]).toFixed(2)}</td>
    </tr>
  `).join('');
}

function restorePersistentState() {
  try {
    const savedManual = JSON.parse(localStorage.getItem('volt-ledger-manual') || '[]');
    if (Array.isArray(savedManual) && savedManual.length) {
      state.manualRows = savedManual;
    }
  } catch (error) {
    state.manualRows = [];
  }

  try {
    const savedAppliance = JSON.parse(localStorage.getItem('volt-ledger-appliances') || '[]');
    if (Array.isArray(savedAppliance) && savedAppliance.length) {
      state.appliances = savedAppliance;
    }
  } catch (error) {
    state.appliances = [];
  }
}

function persistState() {
  localStorage.setItem('volt-ledger-manual', JSON.stringify(state.manualRows));
  localStorage.setItem('volt-ledger-appliances', JSON.stringify(state.appliances));
}

setInterval(persistState, 5000);

restorePersistentState();
renderAppliances();
renderManualEntries();
initialAlerts();
renderArchitecture();
renderModelComparison();
attachApplianceEvents();
attachDatasetEvents();
setupLiveStream();
loadInitialData();
