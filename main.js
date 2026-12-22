{
  // ---------- 24-hour chart (illustrative) ----------
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('chart');
  const scrub = document.getElementById('scrub');
  const readout = document.getElementById('readout');
  const OUT_START = 17.5, OUT_END = 21.5;

  const phases = [
    { to: 6, src: 'grid', tag: 'Grid', text: 'Grid power runs the site. Your batteries sit fully charged and ready.' },
    { to: 9, src: 'sun', tag: 'Solar', text: 'Morning sun starts topping up the batteries.' },
    { to: 15, src: 'sun', tag: 'Solar', text: 'Solar runs the site and charges the batteries, so you buy less from the grid.' },
    { to: OUT_START, src: 'sun', tag: 'Solar', text: 'The sun fades. The batteries are full for the evening.' },
    { to: OUT_END, src: 'bess', tag: 'INKUBE BESS', text: 'Grid outage. Your BESS took over instantly, so nothing flickers.' },
    { to: 24.01, src: 'grid', tag: 'Grid', text: 'The grid is back. The BESS hands over quietly and recharges overnight.' }
  ];

  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const fmt = t => {
    const mins = Math.round(t * 60), h = Math.floor(mins / 60) % 24, m = mins % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  };
  const sun = t => (t < 6 || t > 18) ? 0 : Math.exp(-((t - 12) ** 2) / 6.5);

  let geo = null, marker = null;

  function draw() {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';
    const top = 40, base = H - 34, supply = top + (base - top) * 0.62;
    const x = t => (t / 24) * W;
    geo = { W, H, top, base, supply, x };

    const defs = el('defs', {}, svg);
    const grad = el('linearGradient', { id: 'sunfill', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#F4C3B3', 'stop-opacity': '.9' }, grad);
    el('stop', { offset: '1', 'stop-color': '#F4C3B3', 'stop-opacity': '0' }, grad);

    // outage band
    el('rect', { x: x(OUT_START), y: top - 18, width: x(OUT_END) - x(OUT_START), height: base - top + 18, rx: 10, fill: '#DC4A38', opacity: '.38' }, svg);
    const ot = el('text', { x: (x(OUT_START) + x(OUT_END)) / 2, y: top - 2, 'text-anchor': 'middle', class: 't-strong' }, svg);
    ot.textContent = 'Grid outage';

    // solar curve
    let d = `M0 ${base}`;
    for (let t = 0; t <= 24; t += 0.1) d += ` L${x(t).toFixed(1)} ${(base - sun(t) * (base - top - 10)).toFixed(1)}`;
    el('path', { d: d + ` L${W} ${base} Z`, fill: 'url(#sunfill)' }, svg);
    el('path', { d, fill: 'none', stroke: '#F4C3B3', 'stroke-width': 2 }, svg);
    if (W > 420) {
      const st = el('text', { x: x(12), y: top + 4, 'text-anchor': 'middle' }, svg);
      st.textContent = 'Solar charges the battery';
    }

    // supply line: cream, red where the BESS carries it
    el('line', { x1: 0, x2: W, y1: supply, y2: supply, stroke: '#F5EEE4', 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
    el('line', { x1: x(OUT_START), x2: x(OUT_END), y1: supply, y2: supply, stroke: '#DC4A38', 'stroke-width': 5 }, svg);
    el('circle', { cx: x(OUT_START), cy: supply, r: 6, fill: '#DC4A38', stroke: '#F5EEE4', 'stroke-width': 2 }, svg);
    const sl = el('text', { x: 4, y: supply - 12 }, svg);
    sl.textContent = 'Your power supply';

    // axis
    el('line', { x1: 0, x2: W, y1: base, y2: base, stroke: '#4A3029' }, svg);
    const step = W < 520 ? 6 : 3;
    for (let t = 0; t <= 24; t += step) {
      const tx = el('text', { x: x(t), y: H - 8, 'text-anchor': t === 0 ? 'start' : t === 24 ? 'end' : 'middle' }, svg);
      tx.textContent = t === 24 ? '24:00' : fmt(t);
    }

    // marker
    marker = el('g', {}, svg);
    el('line', { y1: top + 8, y2: base, stroke: '#F5EEE4', 'stroke-width': 1.5, 'stroke-dasharray': '3 4', opacity: '.7' }, marker);
    el('circle', { cy: supply, r: 9, fill: '#F5EEE4' }, marker);
    update();
  }

  function update(t = Number(scrub.value)) {
    const p = phases.find(ph => t < ph.to);
    if (marker && geo) {
      marker.setAttribute('transform', `translate(${geo.x(t)} 0)`);
      marker.querySelector('circle').setAttribute('fill', p.src === 'bess' ? '#DC4A38' : '#F5EEE4');
    }
    readout.innerHTML = '';
    const b = document.createElement('b'); b.textContent = fmt(t);
    const s = document.createElement('span'); s.className = 'src ' + p.src; s.textContent = p.tag;
    readout.append(b, s, document.createTextNode(p.text));
    scrub.setAttribute('aria-valuetext', `${fmt(t)}, ${p.tag}: ${p.text}`);
  }

  const fromPointer = e => {
    if (!geo) return;
    const r = svg.getBoundingClientRect();
    const t = Math.min(24, Math.max(0, ((e.clientX - r.left) / r.width) * 24));
    scrub.value = (Math.round(t * 4) / 4).toString();
    update();
  };
  let dragging = false;
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); fromPointer(e); });
  svg.addEventListener('pointermove', e => { if (dragging || e.pointerType === 'mouse') fromPointer(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });
  scrub.addEventListener('input', update);

  const chartObserver = new ResizeObserver(draw);
  chartObserver.observe(svg);

  // ---------- one-time demo: the marker sweeps through the day so visitors see the chart is live ----------
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let sweep = 0, touched = false;
  const stopSweep = () => { touched = true; cancelAnimationFrame(sweep); readout.setAttribute('aria-live', 'polite'); };
  ['pointerdown', 'keydown'].forEach(ev => { svg.addEventListener(ev, stopSweep); scrub.addEventListener(ev, stopSweep); });
  const inOut = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const sweepObserver = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    sweepObserver.disconnect();
    if (touched || reduce.matches) return;
    readout.setAttribute('aria-live', 'off');
    const from = 6, to = Number(scrub.value), dur = 1600, t0 = performance.now();
    const step = now => {
      if (touched) return;
      const k = Math.min(1, (now - t0) / dur);
      update(from + (to - from) * inOut(k));
      if (k < 1) sweep = requestAnimationFrame(step);
      else { readout.setAttribute('aria-live', 'polite'); update(); }
    };
    sweep = requestAnimationFrame(step);
  }, { threshold: 0.6 });
  sweepObserver.observe(svg);

  // ---------- applications tags ----------
  const uses = [
    ['Renewable energy integration', 't-red', -3, 'Store midday solar and use it after sunset.'],
    ['Peak shaving', 't-brown', 2, 'Draw from the battery when tariffs peak, and cut your demand charges.'],
    ['Load leveling', 't-blush', -1.5, 'Charge when demand is low and discharge when it is high, smoothing the load on your supply.'],
    ['Uninterruptible power supply', 't-line', 3, 'Instant switchover keeps sensitive equipment running without a flicker.'],
    ['Power backup', 't-line', 1.5, 'Carry the whole site through outages, with your diesel generator as a second line.'],
    ['Black start', 't-sand', -2, 'Restart equipment after a total blackout, with no outside power needed.'],
    ['Remote sites', 't-red', 2.5, 'Pair with solar to power off-grid towers, farms and camps.']
  ];
  const tags = document.getElementById('tags');
  const detail = document.getElementById('tagDetail');
  tags.innerHTML = uses.map(([name, cls, rot], i) =>
    `<button type="button" class="tag ${cls}" style="--rot:${rot}deg" data-i="${i}" aria-pressed="false">${name}</button>`).join('');
  const select = (i, animate) => {
    tags.querySelectorAll('.tag').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.i == i)));
    detail.innerHTML = '';
    const b = document.createElement('b'); b.textContent = uses[i][0] + '. ';
    detail.append(b, document.createTextNode(uses[i][3]));
    if (animate && detail.animate) {
      // state change: a short blur-masked fade shows the text was swapped
      detail.animate(reduce.matches
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(4px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }],
        { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
  };
  tags.addEventListener('click', e => { const b = e.target.closest('.tag'); if (b && b.getAttribute('aria-pressed') !== 'true') select(b.dataset.i, true); });
  select(1, false);
}
