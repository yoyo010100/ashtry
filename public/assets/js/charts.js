/* =========================================================================
   Ashtry — tiny SVG/HTML chart kit (no libraries)
   lineChart  → trends over time, crosshair + tooltip
   barChart   → monthly magnitudes, per-bar tooltip
   hBarChart  → ranked lists (products, categories), per-row tooltip
   Charts redraw on container resize.
   ========================================================================= */

const CHART_COLORS = { primary: '#D71920', secondary: '#3B6FB6' }; // validated pair (CVD-safe)

const chartRegistry = new Map();
const chartResizer = 'ResizeObserver' in window ? new ResizeObserver(entries => {
  entries.forEach(en => {
    const entry = chartRegistry.get(en.target);
    if (entry && Math.abs(en.contentRect.width - entry.width) > 4) entry.draw();
  });
}) : null;

function registerChart(el, draw) {
  const entry = { width: el.clientWidth, draw: () => { entry.width = el.clientWidth; draw(); } };
  chartRegistry.set(el, entry);
  chartResizer?.observe(el);
  draw();
}

function niceMax(v) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * exp;
}

function chartLegend(series) {
  if (series.length < 2) return '';
  return `<div class="chart-legend">${series.map(s => `
    <span><i class="${s.dashed ? 'dashed' : ''}" style="--c:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}

function showTip(el, html, x, y) {
  let tip = el.querySelector('.chart-tip');
  if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; el.appendChild(tip); }
  tip.innerHTML = html;
  const w = el.clientWidth;
  const left = Math.min(Math.max(x, 70), w - 70);
  tip.style.transform = `translate(${left}px, ${y}px) translate(-50%, -100%)`;
  tip.classList.add('show');
}
function hideTip(el) { el.querySelector('.chart-tip')?.classList.remove('show'); }

/* ---------- Line chart ---------- */
function lineChart(el, { labels, series, format = v => v, height = 240, yMax = null }) {
  registerChart(el, () => {
    const W = Math.max(el.clientWidth, 280), H = height;
    const pad = { l: 56, r: 14, t: 14, b: 28 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = yMax ?? niceMax(Math.max(...series.flatMap(s => s.values)) * 1.08);
    const x = i => pad.l + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
    const y = v => pad.t + ih - (v / max) * ih;
    const step = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 56)));

    const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `
      <line x1="${pad.l}" x2="${W - pad.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="grid"/>
      <text x="${pad.l - 8}" y="${y(max * f) + 4}" class="axis" text-anchor="end">${esc(format(max * f, true))}</text>`).join('');
    const xLabels = labels.map((l, i) => i % step === 0 || i === labels.length - 1
      ? `<text x="${x(i)}" y="${H - 8}" class="axis" text-anchor="middle">${esc(l)}</text>` : '').join('');

    const paths = series.map((s, si) => {
      const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      const area = si === 0 ? `<path d="${d} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="url(#grad-${el.id})" class="area"/>` : '';
      return `${area}<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"
        class="line" ${s.dashed ? 'stroke-dasharray="6 5"' : 'pathLength="1"'}/>`;
    }).join('');

    el.innerHTML = `${chartLegend(series)}
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(series.map(s => s.name).join(', '))} chart">
        <defs><linearGradient id="grad-${el.id}" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="${series[0].color}" stop-opacity=".16"/><stop offset="1" stop-color="${series[0].color}" stop-opacity="0"/>
        </linearGradient></defs>
        ${grid}${xLabels}${paths}
        <line class="crosshair" y1="${pad.t}" y2="${pad.t + ih}" x1="0" x2="0"/>
        ${series.map((s, si) => `<circle class="hover-dot" data-s="${si}" r="5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`).join('')}
        <rect class="hit" x="${pad.l}" y="${pad.t}" width="${iw}" height="${ih}" fill="transparent"/>
      </svg>`;

    const svg = el.querySelector('svg');
    const hit = svg.querySelector('.hit');
    const legendH = el.querySelector('.chart-legend')?.offsetHeight || 0;
    const move = e => {
      const rect = svg.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - pad.l) / iw) * (labels.length - 1))));
      svg.classList.add('hovering');
      const cx = x(i);
      const ch = svg.querySelector('.crosshair'); ch.setAttribute('x1', cx); ch.setAttribute('x2', cx);
      svg.querySelectorAll('.hover-dot').forEach(dot => {
        const s = series[dot.dataset.s];
        dot.setAttribute('cx', cx); dot.setAttribute('cy', y(s.values[i]));
      });
      const topY = Math.min(...series.map(s => y(s.values[i])));
      const scale = rect.width / W;
      showTip(el, `<strong>${esc(labels[i])}</strong>${series.map(s => `
        <div class="tip-row"><i style="--c:${s.color}"></i>${esc(s.name)}<b>${esc(format(s.values[i]))}</b></div>`).join('')}`,
        cx * scale, topY * scale + legendH - 10);
    };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', () => { svg.classList.remove('hovering'); hideTip(el); });
  });
}

/* ---------- Vertical bar chart ---------- */
function barChart(el, { labels, values, format = v => v, height = 240, color = CHART_COLORS.primary, highlightLast = true }) {
  registerChart(el, () => {
    const W = Math.max(el.clientWidth, 280), H = height;
    const pad = { l: 56, r: 10, t: 14, b: 28 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = niceMax(Math.max(...values) * 1.08);
    const slot = iw / values.length;
    const bw = Math.max(6, Math.min(36, slot * 0.62));
    const y = v => pad.t + ih - (v / max) * ih;
    const step = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 44)));

    const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `
      <line x1="${pad.l}" x2="${W - pad.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="grid"/>
      <text x="${pad.l - 8}" y="${y(max * f) + 4}" class="axis" text-anchor="end">${esc(format(max * f, true))}</text>`).join('');
    const bars = values.map((v, i) => {
      const bx = pad.l + slot * i + (slot - bw) / 2;
      const bh = Math.max(0, y(0) - y(v));
      const r = Math.min(4, bw / 2, bh);
      // Rounded top only, anchored square to the baseline
      const d = `M${bx},${y(0)} V${y(v) + r} Q${bx},${y(v)} ${bx + r},${y(v)} H${bx + bw - r} Q${bx + bw},${y(v)} ${bx + bw},${y(v) + r} V${y(0)} Z`;
      const fade = highlightLast && i !== values.length - 1 ? 'opacity=".78"' : '';
      return `<g class="bar-g" data-i="${i}">
        <rect x="${pad.l + slot * i}" y="${pad.t}" width="${slot}" height="${ih}" fill="transparent"/>
        <path d="${d}" fill="${color}" ${fade} class="bar" style="animation-delay:${i * 30}ms"/>
        ${i % step === 0 || i === labels.length - 1 ? `<text x="${bx + bw / 2}" y="${H - 8}" class="axis" text-anchor="middle">${esc(labels[i])}</text>` : ''}
      </g>`;
    }).join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Bar chart">${grid}${bars}</svg>`;
    const svg = el.querySelector('svg');
    svg.querySelectorAll('.bar-g').forEach(g => {
      const i = +g.dataset.i;
      const show = () => {
        const rect = svg.getBoundingClientRect(), scale = rect.width / W;
        svg.querySelectorAll('.bar-g').forEach(o => o.classList.toggle('dim', o !== g));
        showTip(el, `<strong>${esc(labels[i])}</strong><div class="tip-row">${esc(format(values[i]))}</div>`,
          (pad.l + slot * i + slot / 2) * scale, y(values[i]) * scale - 8);
      };
      g.addEventListener('pointerenter', show);
      g.addEventListener('pointerdown', show);
      g.addEventListener('pointerleave', () => { svg.querySelectorAll('.bar-g').forEach(o => o.classList.remove('dim')); hideTip(el); });
    });
  });
}

/* ---------- Horizontal bars (HTML, great for long labels) ---------- */
function hBarChart(el, { items, format = v => v, color = CHART_COLORS.primary, sub = null }) {
  const max = Math.max(...items.map(i => i.value), 1);
  el.innerHTML = `<div class="hbars">${items.map((it, i) => `
    <div class="hbar" data-i="${i}">
      <div class="hbar-label">${it.icon ? `<span class="hbar-icon">${it.icon}</span>` : ''}<span>${esc(it.label)}</span></div>
      <div class="hbar-track"><div class="hbar-fill" style="--w:${(it.value / max) * 100}%;--c:${color};animation-delay:${i * 50}ms"></div></div>
      <div class="hbar-value">${esc(format(it.value))}</div>
    </div>`).join('')}</div>`;
  el.querySelectorAll('.hbar').forEach(row => {
    const it = items[row.dataset.i];
    row.addEventListener('pointerenter', () => {
      const r = row.getBoundingClientRect(), base = el.getBoundingClientRect();
      showTip(el, `<strong>${esc(it.label)}</strong><div class="tip-row">${esc(format(it.value))}</div>${sub ? `<div class="tip-row muted">${esc(sub(it))}</div>` : ''}`,
        base.width / 2, r.top - base.top - 4);
    });
    row.addEventListener('pointerleave', () => hideTip(el));
  });
}
