import { formatNumber } from './utils.js';

export function setText(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = value;
}

export function setHtml(id, html) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = html;
}

export function renderTableRows(selector, rowsHtml) {
  const table = document.querySelector(selector);
  if (!table) return;
  table.innerHTML = rowsHtml;
}

export function renderBadge(value) {
  const key = value.toLowerCase();
  return `<span class="badge ${key}">${key.toUpperCase()}</span>`;
}

export function emptyState(message, colspan = 4) {
  return `<tr><td colspan="${colspan}" style="color:var(--ink-soft);">${message}</td></tr>`;
}

export function populateSelect(select, options, placeholder = '') {
  if (!select) return;
  select.innerHTML = '';
  if (placeholder) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = placeholder;
    select.appendChild(opt);
  }
  options.forEach((option) => {
    const item = document.createElement('option');
    item.value = option.value;
    item.textContent = option.label;
    select.appendChild(item);
  });
}

export function updateAlertList(alerts) {
  const tbody = document.getElementById('alertTable');
  if (!tbody) return;

  if (!alerts.length) {
    tbody.innerHTML = emptyState('No events yet.', 4);
    return;
  }

  tbody.innerHTML = alerts.map((alert) => `
    <tr>
      <td>${alert.time}</td>
      <td>${renderBadge(alert.severity || 'warn')}</td>
      <td>${alert.label}</td>
      <td class="num">${formatNumber(alert.power || 0, 2)}</td>
    </tr>
  `).join('');
}

export function updateRecommendations(items) {
  const el = document.getElementById('recoList');
  if (!el) return;
  el.innerHTML = items.map((item) => `
    <div class="reco">
      <span class="mark ${item.m}"></span>
      <div>
        <h4>${item.h}</h4>
        <p>${item.t}</p>
      </div>
    </div>
  `).join('');
}
