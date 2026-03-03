/**
 * OpenResearch — Block Renderer
 *
 * Core engine: converts a JSON blocks array → HTML in the DOM.
 * Also handles HTML/PDF export.
 *
 * Dependencies:
 *   - assets/shared.css (for all class-based styles)
 *   - assets/charts.js  (for chart blocks, optional)
 *   - Chart.js 4.x CDN  (for chart blocks, optional)
 *
 * Usage:
 *   OR.renderReport(reportData, document.getElementById('container'));
 *   OR.exportToHTML(reportData);
 *   OR.exportToPDF();
 */

const OR = window.OR || {};

// ── Internal state ────────────────────────────────────────────
let _pendingCharts = []; // { canvasId, type, config }
let _chartCounter  = 0;

// ── Utility ───────────────────────────────────────────────────
function _esc(str) {
  if (typeof str !== 'string') return str ?? '';
  return str
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;');
}

function _uid() {
  return 'c' + (++_chartCounter) + '_' + Math.random().toString(36).slice(2, 6);
}

// Converts \n in text to <br>
function _nl2br(str) {
  return _esc(str).replace(/\n/g, '<br>');
}

// ── Main entry point ──────────────────────────────────────────

/**
 * Render all blocks into a DOM container.
 * Charts are initialized after HTML is set.
 * @param {object} reportData  — { meta, blocks }
 * @param {HTMLElement} container
 */
OR.renderReport = function(reportData, container) {
  _pendingCharts = [];

  const blocks = Array.isArray(reportData) ? reportData : (reportData.blocks || []);
  const html = blocks.map(OR.renderBlockHTML).filter(Boolean).join('\n');

  container.innerHTML = html;
  OR._initCharts();
};

/**
 * Render a single block to an HTML string.
 * @param {object} block
 * @returns {string}
 */
OR.renderBlockHTML = function(block) {
  if (!block || !block.type) return '';
  switch (block.type) {
    case 'hero':           return OR._hero(block);
    case 'section-header': return OR._sectionHeader(block);
    case 'text':           return OR._text(block);
    case 'callout':        return OR._callout(block);
    case 'stat-grid':      return OR._statGrid(block);
    case 'cards':          return OR._cards(block);
    case 'table':          return OR._table(block);
    case 'progress':       return OR._progress(block);
    case 'chart-bar':      return OR._chartBar(block);
    case 'chart-line':     return OR._chartLine(block);
    case 'chart-doughnut': return OR._chartDoughnut(block);
    case 'divider':        return OR._divider(block);
    case 'sources':        return OR._sources(block);
    default: return '';
  }
};

// ── Initialize chart.js instances after render ────────────────
OR._initCharts = function() {
  if (!_pendingCharts.length) return;
  // Defer slightly so canvas is in DOM and sized correctly
  requestAnimationFrame(() => {
    _pendingCharts.forEach(({ id, type, config }) => {
      if (typeof openCharts !== 'undefined' && openCharts[type]) {
        openCharts[type](id, config);
      }
    });
  });
};

// ════════════════════════════════════════════════════════════════
// BLOCK RENDERERS
// ════════════════════════════════════════════════════════════════

// ── Hero ─────────────────────────────────────────────────────
OR._hero = function(b) {
  const stats = (b.stats || []).map(s => `
    <div>
      <span class="hero-stat-value">${_esc(s.value)}</span>
      <span class="hero-stat-label">${_esc(s.label)}</span>
    </div>`).join('');

  return `
<div class="hero">
  ${b.badge ? `<div class="hero-badge"><span class="hero-badge-dot"></span>${_esc(b.badge)}</div>` : ''}
  <h1>${_esc(b.title || 'Untitled Report')}</h1>
  ${b.subtitle ? `<p class="hero-sub">${_nl2br(b.subtitle)}</p>` : ''}
  ${stats ? `<div class="hero-stats">${stats}</div>` : ''}
</div>`;
};

// ── Section Header ────────────────────────────────────────────
OR._sectionHeader = function(b) {
  return `
<div class="section">
  <div class="section-header">
    <div class="section-num">${_esc(b.number || '')}</div>
    <div>
      <div class="section-title">${_esc(b.title || '')}</div>
      ${b.description ? `<div class="section-desc">${_esc(b.description)}</div>` : ''}
    </div>
  </div>
</div>`;
};

// ── Text (paragraph) ─────────────────────────────────────────
OR._text = function(b) {
  if (!b.content) return '';
  return `
<div class="section" style="padding-top:0;padding-bottom:24px;">
  <p style="color:var(--text2);line-height:1.75;font-size:.95rem;">${_nl2br(b.content)}</p>
</div>`;
};

// ── Callout ───────────────────────────────────────────────────
OR._callout = function(b) {
  const variantMap = {
    success: 'callout-green',
    warning: 'callout-yellow',
    danger:  'callout-red',
    info:    '',
  };
  const cls = variantMap[b.variant] || '';
  return `
<div class="section" style="padding-top:0;padding-bottom:24px;">
  <div class="callout ${cls}">
    ${b.title ? `<div class="callout-title">${_esc(b.title)}</div>` : ''}
    <p>${_nl2br(b.text || b.content || '')}</p>
  </div>
</div>`;
};

// ── Stat Grid ─────────────────────────────────────────────────
OR._statGrid = function(b) {
  const items = (b.items || []).map(s => `
    <div class="stat-box">
      <span class="stat-box-value">${_esc(s.value)}</span>
      <span class="stat-box-label">${_esc(s.label)}</span>
    </div>`).join('');

  return `
<div class="section" style="padding-top:0;">
  <div class="stat-grid">${items}</div>
</div>`;
};

// ── Cards ─────────────────────────────────────────────────────
OR._cards = function(b) {
  const items = (b.items || []).map(c => {
    const badgeHtml = c.badge
      ? `<span class="badge badge-accent">${_esc(c.badge)}</span>` : '';
    const langHtml = c.lang
      ? `<span class="lang-badge lang-${_esc(c.lang)}">${_esc(c.lang.toUpperCase())}</span>` : '';
    return `
    <div class="card">
      ${c.icon ? `<div style="font-size:1.5rem;margin-bottom:12px;">${_esc(c.icon)}</div>` : ''}
      <div class="card-title">${_esc(c.title || '')}</div>
      <div class="card-desc">${_nl2br(c.description || '')}</div>
      ${(badgeHtml || langHtml) ? `<div class="card-footer">${badgeHtml}${langHtml}</div>` : ''}
    </div>`;
  }).join('');

  return `
<div class="section" style="padding-top:0;">
  <div class="cards">${items}</div>
</div>`;
};

// ── Table ─────────────────────────────────────────────────────
OR._table = function(b) {
  const headers = (b.headers || []).map(h =>
    `<th>${_esc(h)}</th>`).join('');

  const rows = (b.rows || []).map(row => {
    const cells = (Array.isArray(row) ? row : [row]).map(cell =>
      `<td>${_esc(String(cell ?? ''))}</td>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  return `
<div class="section" style="padding-top:0;">
  <div class="table-wrap">
    <table>
      ${headers ? `<thead><tr>${headers}</tr></thead>` : ''}
      <tbody>${rows}</tbody>
    </table>
  </div>
</div>`;
};

// ── Progress Bars ─────────────────────────────────────────────
OR._progress = function(b) {
  const items = (b.items || []).map(p => {
    const pct = Math.min(100, Math.max(0, Number(p.value) || 0));
    return `
    <div class="progress-row">
      <span class="progress-label">${_esc(p.label)}</span>
      <div class="progress-bar-wrap">
        <div class="progress-bar-fill" style="width:${pct}%;${p.color ? `background:${_esc(p.color)};` : ''}"></div>
      </div>
      <span class="progress-value">${pct}%</span>
    </div>`;
  }).join('');

  return `
<div class="section" style="padding-top:0;">
  ${b.title ? `<div class="section-title" style="margin-bottom:16px;">${_esc(b.title)}</div>` : ''}
  ${items}
</div>`;
};

// ── Chart: Bar ────────────────────────────────────────────────
OR._chartBar = function(b) {
  const id = _uid();
  _pendingCharts.push({ id, type: b.horizontal ? 'hbar' : 'bar', config: {
    labels:  b.labels   || [],
    data:    b.data     || [],
    color:   b.color,
    title:   b.title,
    datasets: b.datasets,
  }});
  return OR._chartWrap(id, b.title);
};

// ── Chart: Line ───────────────────────────────────────────────
OR._chartLine = function(b) {
  const id = _uid();
  _pendingCharts.push({ id, type: 'line', config: {
    labels:   b.labels   || [],
    datasets: b.datasets || [],
    fill:     b.fill,
    smooth:   b.smooth !== false,
  }});
  return OR._chartWrap(id, b.title);
};

// ── Chart: Doughnut / Pie ─────────────────────────────────────
OR._chartDoughnut = function(b) {
  const id = _uid();
  _pendingCharts.push({ id, type: b.pie ? 'pie' : 'doughnut', config: {
    labels: b.labels || [],
    data:   b.data   || [],
    colors: b.colors,
    pie:    !!b.pie,
  }});
  return OR._chartWrap(id, b.title);
};

// Shared chart wrapper HTML
OR._chartWrap = function(id, title) {
  return `
<div class="section" style="padding-top:0;">
  <div class="chart-wrap">
    ${title ? `<div class="chart-title">${_esc(title)}</div>` : ''}
    <div class="chart-canvas-wrap">
      <canvas id="${id}"></canvas>
    </div>
  </div>
</div>`;
};

// ── Divider ───────────────────────────────────────────────────
OR._divider = function() {
  return '<div class="section-divider"></div>';
};

// ── Sources ───────────────────────────────────────────────────
OR._sources = function(b) {
  const items = (b.items || []).map((s, i) => `
    <div class="source-item">
      <span class="source-num">${i + 1}</span>
      <span class="source-text">
        ${s.url
          ? `<a href="${_esc(s.url)}" target="_blank" rel="noopener">${_esc(s.text || s.url)}</a>`
          : _esc(s.text || '')}
      </span>
    </div>`).join('');

  return `
<div class="section" style="padding-top:0;">
  <div class="section-title" style="margin-bottom:16px;">Sources &amp; References</div>
  <div class="sources">${items}</div>
</div>`;
};

// ════════════════════════════════════════════════════════════════
// EXPORT FUNCTIONS
// ════════════════════════════════════════════════════════════════

/**
 * Export report as a standalone HTML file.
 * Fetches shared.css and embeds it inline.
 * @param {object} reportData  — full report object (meta + blocks)
 */
OR.exportToHTML = async function(reportData) {
  const meta   = reportData.meta   || reportData;
  const blocks = reportData.blocks || [];

  // Render blocks to HTML string
  _pendingCharts = [];
  const contentHTML = blocks.map(OR.renderBlockHTML).filter(Boolean).join('\n');

  // Build chart init scripts
  const chartScripts = _pendingCharts.map(({ id, type, config }) =>
    `openCharts.${type}('${id}', ${JSON.stringify(config)});`
  ).join('\n');

  const hasCharts = _pendingCharts.length > 0;

  // Fetch shared CSS
  let inlineCSS = '';
  try {
    const res = await fetch(OR._assetsBase + 'shared.css');
    inlineCSS = await res.text();
  } catch (_) {
    inlineCSS = '/* Could not load shared.css — attach it manually */';
  }

  const slug  = meta.slug  || 'report';
  const title = meta.title || 'Report';
  const date  = new Date().toISOString().slice(0, 10);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${_esc(title)} — OpenResearch</title>
  <style>
${inlineCSS}
  </style>
  ${hasCharts ? `<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"><\/script>` : ''}
</head>
<body>

<nav class="nav">
  <div class="nav-inner">
    <div class="nav-logo">
      <div class="nav-logo-dot"></div>
      OpenResearch
    </div>
    <div style="margin-left:auto;font-size:.75rem;color:var(--text3);">
      Exported ${date}
    </div>
  </div>
</nav>

<div class="breadcrumb">
  <span>OpenResearch</span>
  <span class="breadcrumb-sep">›</span>
  <span>${_esc(meta.category || 'Report')}</span>
  <span class="breadcrumb-sep">›</span>
  <span>${_esc(title)}</span>
</div>

${contentHTML}

<div class="footer">
  OpenResearch · ${_esc(title)} · ${date}
</div>

${hasCharts ? `
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"><\/script>
<script>
// OpenResearch chart helpers (minimal inline version)
const openCharts = {
  _defaults: {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#9ca3bf' } }, tooltip: { backgroundColor: '#1a1d27', borderColor: '#2e3347', borderWidth: 1, titleColor: '#e4e6f0', bodyColor: '#9ca3bf' } },
    scales: { x: { ticks: { color: '#9ca3bf' }, grid: { color: 'rgba(46,51,71,.5)' } }, y: { ticks: { color: '#9ca3bf' }, grid: { color: 'rgba(46,51,71,.5)' } } }
  },
  bar: (id, c) => new Chart(document.getElementById(id), { type: 'bar', data: { labels: c.labels, datasets: [{ data: c.data, backgroundColor: (c.color||'#6c5ce7')+'cc', borderColor: c.color||'#6c5ce7', borderWidth:1, borderRadius:6 }] }, options: openCharts._defaults }),
  hbar: (id, c) => new Chart(document.getElementById(id), { type: 'bar', data: { labels: c.labels, datasets: [{ data: c.data, backgroundColor: (c.color||'#6c5ce7')+'cc' }] }, options: { ...openCharts._defaults, indexAxis: 'y' } }),
  line: (id, c) => new Chart(document.getElementById(id), { type: 'line', data: { labels: c.labels, datasets: c.datasets.map((d,i) => ({ label: d.label, data: d.data, borderColor: d.color||'#6c5ce7', backgroundColor: 'transparent', borderWidth:2.5, tension:0.35 })) }, options: openCharts._defaults }),
  doughnut: (id, c) => new Chart(document.getElementById(id), { type: 'doughnut', data: { labels: c.labels, datasets: [{ data: c.data, backgroundColor: (c.colors||['#6c5ce7','#0984e3','#00b894','#fdcb6e']).map(x=>x+'cc'), borderWidth:2 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color:'#9ca3bf' }, position:'right' }, tooltip: openCharts._defaults.plugins.tooltip } } }),
  pie: (id, c) => openCharts.doughnut(id, c),
};
${chartScripts}
<\/script>` : ''}

</body>
</html>`;

  // Trigger download
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = slug + '.html';
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * Export report as PDF via browser print dialog.
 * User chooses "Save as PDF" in the print dialog.
 */
OR.exportToPDF = function() {
  // Inject print-specific CSS if not already present
  if (!document.getElementById('or-print-css')) {
    const style = document.createElement('style');
    style.id = 'or-print-css';
    style.media = 'print';
    style.textContent = `
      @page { margin: 20mm; }
      body { background: #fff !important; color: #111 !important; }
      .nav, .breadcrumb, .footer, .btn, [data-no-print] { display: none !important; }
      .card { break-inside: avoid; }
      .section { break-inside: avoid; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    `;
    document.head.appendChild(style);
  }
  window.print();
};

// ── Assets base path (auto-detected) ─────────────────────────
// Determines where assets/ folder is relative to the current page
OR._assetsBase = (function() {
  const scripts = document.querySelectorAll('script[src]');
  for (const s of scripts) {
    if (s.src.includes('renderer.js')) {
      return s.src.replace('renderer.js', '');
    }
  }
  return 'assets/';
})();

// Expose globally
window.OR = OR;
