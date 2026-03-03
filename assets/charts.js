/**
 * OpenResearch — Chart Utilities
 * Requires Chart.js 4.x loaded before this file.
 *
 * Usage in your report HTML:
 *   <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
 *   <script src="../assets/charts.js" defer></script>
 *
 * Then in a <script> at bottom of body:
 *   createBarChart('my-canvas-id', { labels, data, title, color })
 */

// ── Default palette (matches shared.css variables) ──
const CHART_COLORS = {
  accent:  '#6c5ce7',
  accent2: '#a29bfe',
  en:      '#0984e3',
  jp:      '#e17055',
  kr:      '#fd79a8',
  cn:      '#e74c3c',
  de:      '#fdcb6e',
  fr:      '#00b894',
  green:   '#00b894',
  yellow:  '#fdcb6e',
  orange:  '#e17055',
  red:     '#d63031',
  blue:    '#0984e3',
  purple:  '#6c5ce7',
};

const CHART_PALETTE = [
  '#6c5ce7', '#0984e3', '#00b894', '#fdcb6e',
  '#fd79a8', '#e74c3c', '#e17055', '#a29bfe',
];

// ── Shared defaults ──
const BASE_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        color: '#9ca3bf',
        font: { size: 12, family: "'Segoe UI', sans-serif" },
        padding: 16,
        usePointStyle: true,
        pointStyleWidth: 8,
      }
    },
    tooltip: {
      backgroundColor: '#1a1d27',
      borderColor: '#2e3347',
      borderWidth: 1,
      titleColor: '#e4e6f0',
      bodyColor: '#9ca3bf',
      padding: 12,
      cornerRadius: 8,
    }
  },
  scales: {
    x: {
      ticks: { color: '#9ca3bf', font: { size: 11 } },
      grid:  { color: 'rgba(46,51,71,.5)' },
      border: { color: '#2e3347' },
    },
    y: {
      ticks: { color: '#9ca3bf', font: { size: 11 } },
      grid:  { color: 'rgba(46,51,71,.5)' },
      border: { color: '#2e3347' },
    }
  }
};

function _mergeDeep(target, source) {
  const out = Object.assign({}, target);
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      out[key] = _mergeDeep(target[key] || {}, source[key]);
    } else {
      out[key] = source[key];
    }
  }
  return out;
}

function _getCanvas(id) {
  const el = document.getElementById(id);
  if (!el) { console.warn(`[charts.js] Canvas #${id} not found`); return null; }
  return el;
}

// ── Bar Chart ──
/**
 * @param {string} id  - canvas element id
 * @param {object} cfg - { labels[], data[], title?, color?, datasets? }
 *   - Use `data` for single dataset
 *   - Use `datasets` for multiple: [{ label, data[], color? }, ...]
 */
function createBarChart(id, cfg) {
  const canvas = _getCanvas(id);
  if (!canvas) return;

  const datasets = cfg.datasets
    ? cfg.datasets.map((ds, i) => ({
        label: ds.label || '',
        data: ds.data,
        backgroundColor: ds.color || CHART_PALETTE[i % CHART_PALETTE.length] + 'cc',
        borderColor:     ds.color || CHART_PALETTE[i % CHART_PALETTE.length],
        borderWidth: 1,
        borderRadius: 6,
        borderSkipped: false,
      }))
    : [{
        label: cfg.title || '',
        data: cfg.data,
        backgroundColor: (cfg.color || CHART_COLORS.accent) + 'cc',
        borderColor:     cfg.color || CHART_COLORS.accent,
        borderWidth: 1,
        borderRadius: 6,
        borderSkipped: false,
      }];

  return new Chart(canvas, {
    type: 'bar',
    data: { labels: cfg.labels, datasets },
    options: _mergeDeep(BASE_OPTS, {
      plugins: { legend: { display: !!cfg.datasets }, title: cfg.title && !cfg.datasets
        ? { display: true, text: cfg.title, color: '#9ca3bf', font: { size: 12 }, padding: { bottom: 12 } }
        : { display: false }
      },
      ...(cfg.horizontal ? { indexAxis: 'y' } : {}),
    }),
  });
}

// ── Horizontal Bar Chart ──
function createHBarChart(id, cfg) {
  return createBarChart(id, { ...cfg, horizontal: true });
}

// ── Line Chart ──
/**
 * @param {string} id  - canvas element id
 * @param {object} cfg - { labels[], datasets[{ label, data[], color? }], title?, fill? }
 */
function createLineChart(id, cfg) {
  const canvas = _getCanvas(id);
  if (!canvas) return;

  const datasets = cfg.datasets.map((ds, i) => {
    const color = ds.color || CHART_PALETTE[i % CHART_PALETTE.length];
    return {
      label: ds.label || '',
      data: ds.data,
      borderColor: color,
      backgroundColor: cfg.fill ? color + '22' : 'transparent',
      borderWidth: 2.5,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBackgroundColor: color,
      fill: !!cfg.fill,
      tension: cfg.smooth !== false ? 0.35 : 0,
    };
  });

  return new Chart(canvas, {
    type: 'line',
    data: { labels: cfg.labels, datasets },
    options: _mergeDeep(BASE_OPTS, {
      plugins: { legend: { display: datasets.length > 1 } },
    }),
  });
}

// ── Doughnut / Pie Chart ──
/**
 * @param {string} id  - canvas element id
 * @param {object} cfg - { labels[], data[], colors[]?, title?, pie? }
 */
function createDoughnutChart(id, cfg) {
  const canvas = _getCanvas(id);
  if (!canvas) return;

  const colors = cfg.colors || CHART_PALETTE.slice(0, cfg.data.length);

  return new Chart(canvas, {
    type: cfg.pie ? 'pie' : 'doughnut',
    data: {
      labels: cfg.labels,
      datasets: [{
        data: cfg.data,
        backgroundColor: colors.map(c => c + 'cc'),
        borderColor:     colors,
        borderWidth: 2,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: cfg.pie ? '0%' : '62%',
      plugins: {
        legend: { ...BASE_OPTS.plugins.legend, position: 'right' },
        tooltip: BASE_OPTS.plugins.tooltip,
      },
    },
  });
}

// ── Radar Chart ──
/**
 * @param {string} id  - canvas element id
 * @param {object} cfg - { labels[], datasets[{ label, data[], color? }] }
 */
function createRadarChart(id, cfg) {
  const canvas = _getCanvas(id);
  if (!canvas) return;

  const datasets = cfg.datasets.map((ds, i) => {
    const color = ds.color || CHART_PALETTE[i % CHART_PALETTE.length];
    return {
      label: ds.label || '',
      data: ds.data,
      borderColor: color,
      backgroundColor: color + '22',
      borderWidth: 2,
      pointRadius: 3,
      pointBackgroundColor: color,
    };
  });

  return new Chart(canvas, {
    type: 'radar',
    data: { labels: cfg.labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: BASE_OPTS.plugins.legend, tooltip: BASE_OPTS.plugins.tooltip },
      scales: {
        r: {
          ticks: { color: '#9ca3bf', font: { size: 10 }, backdropColor: 'transparent' },
          grid:  { color: 'rgba(46,51,71,.6)' },
          pointLabels: { color: '#9ca3bf', font: { size: 11 } },
          angleLines: { color: 'rgba(46,51,71,.6)' },
        }
      }
    },
  });
}

// ── Scatter Chart ──
/**
 * @param {string} id  - canvas element id
 * @param {object} cfg - { datasets[{ label, data[{x,y}], color? }], xLabel?, yLabel? }
 */
function createScatterChart(id, cfg) {
  const canvas = _getCanvas(id);
  if (!canvas) return;

  const datasets = cfg.datasets.map((ds, i) => ({
    label: ds.label || '',
    data: ds.data,
    backgroundColor: (ds.color || CHART_PALETTE[i % CHART_PALETTE.length]) + 'bb',
    borderColor: ds.color || CHART_PALETTE[i % CHART_PALETTE.length],
    borderWidth: 1,
    pointRadius: ds.radius || 6,
  }));

  return new Chart(canvas, {
    type: 'scatter',
    data: { datasets },
    options: _mergeDeep(BASE_OPTS, {
      scales: {
        x: { title: cfg.xLabel ? { display: true, text: cfg.xLabel, color: '#9ca3bf' } : {} },
        y: { title: cfg.yLabel ? { display: true, text: cfg.yLabel, color: '#9ca3bf' } : {} },
      }
    }),
  });
}

// ── Export convenience aliases ──
window.openCharts = {
  bar:      createBarChart,
  hbar:     createHBarChart,
  line:     createLineChart,
  doughnut: createDoughnutChart,
  pie:      (id, cfg) => createDoughnutChart(id, { ...cfg, pie: true }),
  radar:    createRadarChart,
  scatter:  createScatterChart,
  colors:   CHART_COLORS,
  palette:  CHART_PALETTE,
};
