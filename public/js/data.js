export const state = {
  activeSource: 'synthetic',
  csvRows: [],
  manualRows: [],
  appliances: [],
  alerts: [],
  threshold: 3.6,
  livePower: 0,
  liveVoltage: 230,
  liveCurrent: 0,
  energyToday: 0,
  running: true,
  manualMode: false,
  syntheticRows: [],
  currentDay: null
};

export async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

export function buildSyntheticDataset(days = 30) {
  const rows = [];
  const today = new Date();

  for (let dayOffset = days - 1; dayOffset >= 0; dayOffset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - dayOffset);
    const weekend = date.getDay() === 0 || date.getDay() === 6;

    for (let hour = 0; hour < 24; hour += 1) {
      const base = 2.0 + 1.6 * Math.sin(((hour - 6) / 24) * 2 * Math.PI) + 1.1 * Math.max(0, Math.sin(((hour - 18) / 6) * Math.PI));
      const power = Math.max(0.25, (weekend ? base * 0.82 : base) + (Math.random() - 0.5) * 0.35);
      const volt = 228 + Math.random() * 6;
      rows.push({
        day: date.toISOString().slice(0, 10),
        hour,
        power: Number(power.toFixed(3)),
        volt: Number(volt.toFixed(2)),
        curr: Number((power * 1000 / volt).toFixed(2))
      });
    }
  }

  return rows;
}

export function activeDataset() {
  if (state.activeSource === 'csv' && state.csvRows.length) return state.csvRows;
  if (state.activeSource === 'manual' && state.manualRows.length) return state.manualRows;
  return state.syntheticRows;
}

export function getDayRows(day, rows = activeDataset()) {
  return rows.filter((row) => row.day === day).sort((a, b) => a.hour - b.hour);
}

export function getStats(rows) {
  if (!rows.length) return { peak: 0, avg: 0, total: 0, days: 0 };
  const peak = rows.reduce((max, row) => Math.max(max, Number(row.power || 0)), 0);
  const total = rows.reduce((sum, row) => sum + Number(row.power || 0), 0);
  const avg = total / rows.length;
  return {
    peak: Number(peak.toFixed(2)),
    avg: Number(avg.toFixed(2)),
    total: Number(total.toFixed(2)),
    days: [...new Set(rows.map((row) => row.day))].length
  };
}

export function applianceDailyKwh(appliance) {
  return ((Number(appliance.watt) * Number(appliance.qty || 1) * Number(appliance.hrs || 0)) / 1000);
}

export function slugify(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
