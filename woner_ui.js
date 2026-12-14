// ============================================================================
// INTERACTIVE QUARTUS SCHEMATIC (LAGUS3 — D:\LAGUS3_Edit Pure Moore FSM)
// REAL MODELSIM VCD WAVEFORMS (11 SIGNALS, 21,200 ns) & DIP IC PINOUTS
// ============================================================================
(function () {
  const ZONE_COLORS = {
    stage1:  { fill: '#0c4a6e', stroke: '#38bdf8', text: '#e0f2fe' },
    decode:  { fill: '#1e3a8a', stroke: '#60a5fa', text: '#dbeafe' },
    fsm:     { fill: '#4c1d95', stroke: '#c084fc', text: '#f3e8ff' },
    d0:      { fill: '#134e4a', stroke: '#2dd4bf', text: '#ccfbf1' },
    d1:      { fill: '#1e293b', stroke: '#94a3b8', text: '#f1f5f9' },
    d2:      { fill: '#312e81', stroke: '#818cf8', text: '#e0e7ff' },
    out:     { fill: '#064e3b', stroke: '#34d399', text: '#d1fae5' },
    power:   { fill: '#334155', stroke: '#94a3b8', text: '#cbd5e1' },
    other:   { fill: '#1e293b', stroke: '#64748b', text: '#f8fafc' }
  };

  const VIEWS = {
    full:    '140 0 3640 2940',
    stage1:  '2020 20 1740 1520',
    stage2:  '160 320 2020 2580',
    ff:      '1050 320 2720 1180',
    pinD:    '420 760 600 440',
    ledout:  '250 805 1020 2090'
  };

  let currentView = 'full';
  let selectedInst = 'STATE_DECODER';
  let focusedBox = '';

  // Follow BDF connector endpoints so a crossing without a junction stays separate.
  function outputTrace(data, gateName, pinName) {
    const gate = data.symbols.find(s => s.inst === gateName);
    const pin = data.pins.find(p => p.name === pinName);
    const [left, , right, bottom] = gate.rect;
    const start = [(left + right) / 2, bottom].join(',');
    // OR4 input 3 is 48 units below the top in this BDF.
    const or = data.symbols.find(s => s.inst === 'D0_OR');
    const end = pinName === null ? [or.rect[0], or.rect[1] + 48].join(',') : pin.apt.join(',');
    const neighbors = new Map();
    data.connectors.forEach(([x1, y1, x2, y2], index) => {
      const a = [x1, y1].join(','), b = [x2, y2].join(',');
      for (const [from, to] of [[a, b], [b, a]]) {
        if (!neighbors.has(from)) neighbors.set(from, []);
        neighbors.get(from).push({ to, index });
      }
    });
    const queue = [start], previous = new Map([[start, null]]);
    for (let i = 0; i < queue.length && !previous.has(end); i++) {
      for (const { to, index } of neighbors.get(queue[i]) || []) {
        if (previous.has(to)) continue;
        previous.set(to, { from: queue[i], index });
        queue.push(to);
      }
    }
    const trace = new Set();
    for (let step = previous.get(end); step; step = previous.get(step.from)) trace.add(step.index);
    return trace;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function getActiveData() {
    return window.LAGUS3_DATA || null;
  }

  function renderSchematic(viewKey) {
    if (viewKey) currentView = viewKey;
    const svg = document.getElementById('woner-schematic-svg');
    const data = getActiveData();
    if (!svg || !data) return;

    document.querySelectorAll('.woner-view-btn[data-view]').forEach(b => {
      b.classList.toggle('active', b.dataset.view === currentView);
    });

    svg.setAttribute('viewBox', currentView === 'focus' ? focusedBox : VIEWS[currentView]);
    const traceN = currentView === 'ledout' ? outputTrace(data, 'S6_N', 'LED_N') : null;
    const traceC = currentView === 'ledout' ? outputTrace(data, 'S7_N', 'LED_C') : null;

    let out = [];
    // Zone background frames for LAGUS3 Pure Moore
    out.push(`<rect x="180" y="340" width="1920" height="2540" rx="22" fill="rgba(168,85,247,0.05)" stroke="#9333ea" stroke-width="4" stroke-dasharray="16 10"/>`);
    out.push(`<text x="200" y="320" fill="#c084fc" font-size="33" font-weight="800">กล่องซ้าย: Core Pure Moore FSM (74175 + 74138 + S0_N–S7_N + OR–AND–OR → LED_N=S6, LED_C=S7)</text>`);

    out.push(`<rect x="2150" y="180" width="1570" height="1330" rx="22" fill="rgba(14,165,233,0.06)" stroke="#0284c7" stroke-width="4" stroke-dasharray="16 10"/>`);
    out.push(`<text x="2170" y="160" fill="#38bdf8" font-size="33" font-weight="800">กล่องขวา (จัดสายใหม่): Stage 1 (7474 + 74161×2 + PAUSE_NOT) → PULSE / X1 / X0</text>`);

    out.push(`<rect x="330" y="2690" width="880" height="190" rx="16" fill="rgba(16,185,129,0.09)" stroke="#10b981" stroke-width="4" stroke-dasharray="12 8"/>`);
    out.push(`<text x="352" y="2730" fill="#34d399" font-size="25" font-weight="800">✓ Pure Moore Output ต่อตรง: S6 → LED_N และ S7 → LED_C</text>`);

    // Wires
    const dashTrace = ['IN_10_GATE','D0_OR'].includes(selectedInst) && currentView !== 'ledout'
      ? outputTrace(data, 'IN_10_GATE', null) : null;
    for (const [index, c] of data.connectors.entries()) {
      const [x1, y1, x2, y2, lbl] = c;
      let col = lbl ? '#60a5fa' : '#475569';
      let sw = 2.8;
      const isHighlightWire = (dashTrace?.has(index) || lbl === 'PULSE' || lbl === 'S6' || lbl === 'S7' || lbl === 'LED_N' || lbl === 'LED_C');
      if (lbl === 'PULSE') { col = '#fbbf24'; sw = 3.4; }
      else if (lbl === 'S6' || lbl === 'LED_N') { col = '#34d399'; sw = 3.2; }
      else if (lbl === 'S7' || lbl === 'LED_C') { col = '#38bdf8'; sw = 3.2; }
      if (dashTrace?.has(index)) { col = '#fcd34d'; sw = 5; }
      if (traceN?.has(index)) { col = '#34d399'; sw = 9; }
      if (traceC?.has(index)) { col = '#38bdf8'; sw = 9; }
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}"/>`);
      if (lbl) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 5;
        out.push(`<text x="${mx}" y="${my}" fill="${isHighlightWire ? col : '#93c5fd'}" font-size="16" font-weight="700" text-anchor="middle">${esc(lbl)}</text>`);
      }
    }

    // Junctions
    for (const j of data.junctions) {
      out.push(`<circle cx="${j[0]}" cy="${j[1]}" r="4.5" fill="#94a3b8"/>`);
    }

    // Pins
    for (const p of data.pins) {
      const [rx1, ry1, rx2, ry2] = p.rect;
      const w = Math.max(26, rx2 - rx1), h = Math.max(20, ry2 - ry1);
      const isIn = p.dir === 'input';
      const fill = isIn ? '#065f46' : (p.name === 'LED_N' ? '#047857' : (p.name === 'LED_C' ? '#0369a1' : '#7c2d12'));
      const stroke = isIn ? '#34d399' : (p.name === 'LED_N' ? '#6ee7b7' : (p.name === 'LED_C' ? '#7dd3fc' : '#fb923c'));
      out.push(`<g>
        <rect x="${rx1}" y="${ry1}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
        <text x="${rx1 + w / 2}" y="${ry1 + h / 2 + 5}" fill="#fff" font-size="18" font-weight="700" text-anchor="middle">${esc(p.name)}</text>
      </g>`);
    }

    // Symbols
    for (const s of data.symbols) {
      const [x1, y1, x2, y2] = s.rect;
      const w = Math.max(28, x2 - x1), h = Math.max(22, y2 - y1);
      const zc = ZONE_COLORS[s.zone] || ZONE_COLORS.other;
      const isFF = ['7474', '74161', '74175', '74138'].includes(s.type);
      const sw = isFF ? 4.0 : 2.8;
      const selCls = s.inst === selectedInst ? ' woner-sym-selected' : '';
      const fSize = Math.min(20, Math.max(11, Math.floor(Math.min(w, h) / 3.0)));

      out.push(`<g class="woner-sym-node${selCls}" data-inst="${esc(s.inst)}" onclick="window.selectWonerInst('${esc(s.inst)}')">
        <rect x="${x1}" y="${y1}" width="${w}" height="${h}" rx="6" fill="${zc.fill}" stroke="${zc.stroke}" stroke-width="${sw}"/>
        <text x="${x1 + w / 2}" y="${y1 + h / 2 - 2}" fill="${zc.text}" font-size="${fSize}" font-weight="700" text-anchor="middle">${esc(s.type)}</text>
        <text x="${x1 + w / 2}" y="${y1 + h / 2 + fSize}" fill="#cbd5e1" font-size="${Math.max(10, fSize - 2)}" text-anchor="middle">${esc(s.inst)}</text>
      </g>`);
    }

    out.push(`<g onclick="window.selectWonerInst('STATE_DECODER')" style="cursor:pointer;">
      <rect x="470" y="775" width="400" height="72" rx="10" fill="#065f46" stroke="#86efac" stroke-width="3"/>
      <text x="488" y="805" fill="#fff" font-size="19" font-weight="800">✓ 74138 (G1=VCC, G2A/B=GND)</text>
      <text x="488" y="832" fill="#bbf7d0" font-size="16">ต่อ S0_N–S7_N ครบ 8 ช่อง (Y1N แชร์เป็น S1_NOT)</text>
    </g>`);

    svg.innerHTML = out.join('\n');
  }

  window.selectWonerInst = function (instName, focus = false) {
    const data = getActiveData();
    const s = data?.symbols.find(item => item.inst === instName);
    if (!s) return;
    selectedInst = instName;
    if (focus) {
      const [left, top, right, bottom] = s.rect;
      const width = Math.max(290, (right - left) * 2.8);
      const height = Math.max(200, (bottom - top) * 2.2);
      focusedBox = [(left + right - width) / 2, (top + bottom - height) / 2, width, height].join(' ');
    }
    if (focus && ['IN_10_GATE','D0_OR'].includes(instName)) focusedBox = '1280 1080 820 570';
    renderSchematic(focus ? 'focus' : null);
    const picker = document.getElementById('woner-symbol-picker');
    if (picker) picker.value = instName;
    const box = document.getElementById('woner-inspector-body');
    if (!box) return;

    const isFF = ['7474', '74161', '74175', '74138'].includes(s.type);
    const badge = isFF
      ? '<span class="badge-ok" style="background:#7c3aed;">🔲 IC หลัก / Flip-Flop &amp; Counter</span>'
      : '<span class="badge-ok">ชิ้นส่วนในผัง BDF</span>';

    const glossary = window.SIGNAL_GLOSSARY || null;
    const rows = Object.entries(s.conns).map(([pin, net]) => {
      const isUn = net === 'UNCONNECTED';
      const isHighlight = (s.inst === 'STATE_DECODER' && pin === 'G1') || net === 'LED_N|S6' || net === 'LED_C|S7' || net === 'PULSE';
      const cls = isUn ? 'woner-conn-unconn' : '';
      const pInfo = glossary ? glossary.explainPort(pin, s.type) : { short: '', desc: '' };
      const nInfo = glossary ? glossary.explainNet(net) : { alias: '', full: '', desc: '' };
      const aliasHtml = nInfo.alias ? `<div class="net-alias">${esc(nInfo.alias)}</div>` : '';
      const fullHtml = (nInfo.full && nInfo.full !== net) ? `<div class="net-full">${esc(nInfo.full)}</div>` : '';
      const portTip = pInfo.short ? `<div class="port-sub">${esc(pInfo.short)}</div>` : '';
      const portNote = (isUn && pInfo.desc) ? `${pInfo.desc} — ไม่ได้ต่อสายในผังจริง` : nInfo.desc;
      return `<tr class="${cls}"${isHighlight ? ' style="background:#f0fdf4;"' : ''}>
        <td class="col-port"><code>${esc(pin)}</code>${portTip}</td>
        <td class="col-net"><code>${esc(net)}</code>${aliasHtml}</td>
        <td class="col-meaning">${fullHtml}<div class="net-desc">${esc(portNote)}</div></td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div style="margin-bottom:0.45rem;">${badge} <span class="badge-quartus">${esc(s.type)}</span></div>
      <h4>${esc(s.inst)} — ${esc(s.title)}</h4>
      <p style="font-size:0.86rem;line-height:1.58;color:#334155;margin:0.45rem 0 0.65rem;">${esc(s.desc)}</p>
      <div style="font-size:0.8rem;font-weight:700;color:#475569;">การเชื่อมต่อสายจริง + ความหมายทุกขาใน LAGUS3.bdf (D:\\LAGUS3_Edit):</div>
      <div class="inspector-legend">ทริกอ่านไว: ลงท้าย <code>N</code> ในขาควบคุม/สัญญาณกลับขั้ว เช่น <code>RST_N</code>, <code>CLRN</code>, <code>Y0N</code> = Active-LOW (ทำงานที่ 0) • ยกเว้น <code>LED_N</code> ที่ <code>N</code> คือตัวอักษร N • <a href="#signal-glossary-card" style="color:#1d4ed8;font-weight:700;">ดูพจนานุกรมทั้งหมด ↓</a></div>
      <div class="woner-conn-wrap">
        <table class="woner-conn-table">
          <thead><tr><th>ขา (Port)</th><th>สายสัญญาณ (Net)</th><th>ความหมาย &amp; หน้าที่</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  };

  window.setWonerView = function (viewKey) {
    renderSchematic(viewKey);
    if (viewKey === 'stage1') window.selectWonerInst('PRESS_COUNT');
    else if (viewKey === 'stage2') window.selectWonerInst('STATE_DECODER');
    else if (viewKey === 'ff') window.selectWonerInst('RX_FF');
    else if (viewKey === 'pinD') window.selectWonerInst('STATE_DECODER');
    else if (viewKey === 'ledout') window.selectWonerInst('S6_N');
  };

  // ==========================================================================
  // REAL MODELSIM VCD WAVEFORM RENDERER (LAGUS3.msim.vcd — Pure Moore, 21,200 ns)
  // ==========================================================================
  let currentVwfZoom = 'zoom';

  window.setRealVwfZoom = function (mode) {
    currentVwfZoom = mode;
    document.querySelectorAll('.vwf-zoom-btn').forEach(b => b.classList.toggle('active', b.dataset.zoom === mode));
    renderRealVwf();
  };

  function renderRealVwf() {
    const el = document.getElementById('real-vwf-svg');
    const data = getActiveData();
    if (!el || !data || !data.realVwf) return;

    let minT = 0, maxT = 6000;
    if (currentVwfZoom === 'full') { minT = 0; maxT = data.realVwfDuration || 21200; }
    else if (currentVwfZoom === 'tap') { minT = 18500; maxT = 21200; }

    const spanT = maxT - minT;
    const leftPad = 158, rightPad = 24, topPad = 48, rowH = 34;
    const W = 1040, plotW = W - leftPad - rightPad;
    const sx = t => leftPad + ((Math.max(minT, Math.min(t, maxT)) - minT) / spanT) * plotW;

    const channels = [
      { key: 'CLK',       label: 'CLK (100ns)',         color: '#64748b' },
      { key: 'RST_N',     label: 'RST_N (Active-L)',    color: '#f43f5e' },
      { key: 'Morse_In',  label: 'Morse_In (Key)',      color: '#38bdf8' },
      { key: 'PULSE',     label: '⚡ PULSE (Release)',  color: '#f59e0b' },
      { key: 'X1',        label: 'X1 (MSB)',            color: '#a78bfa' },
      { key: 'X0',        label: 'X0 (LSB)',            color: '#c084fc' },
      { key: 'Q2',        label: 'Q2 (MSB)',            color: '#2dd4bf' },
      { key: 'Q1',        label: 'Q1',                  color: '#2dd4bf' },
      { key: 'Q0',        label: 'Q0 (LSB)',            color: '#2dd4bf' },
      { key: 'LED_C',     label: 'LED_C (= S7 ตรง)',    color: '#3b82f6' },
      { key: 'LED_N',     label: 'LED_N (= S6 ตรง)',    color: '#22c55e' }
    ];

    const H = topPad + channels.length * rowH + 42;
    let out = [];
    out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#0b1220"/>`);

    const zones = currentVwfZoom === 'full' ? [
      { a: 200,   b: 3150,  fill: 'rgba(59,130,246,0.14)',  lbl: '(b) ส่ง C → S7' },
      { a: 3150,  b: 5050,  fill: 'rgba(34,197,94,0.14)',   lbl: '(d) ดับ3150→N' },
      { a: 5050,  b: 12850, fill: 'rgba(239,68,68,0.12)',   lbl: '(e) ผิด/ยาวเกิน: E, D, K, —•—•• (ALL OFF)' },
      { a: 13000, b: 15200, fill: 'rgba(244,63,94,0.16)',   lbl: 'N→RST' },
      { a: 15500, b: 18000, fill: 'rgba(245,158,11,0.12)',  lbl: 'T & RST' },
      { a: 18200, b: 21200, fill: 'rgba(34,197,94,0.16)',   lbl: '(a/c) N ค้าง+แตะสั้นไม่ดับ' }
    ] : currentVwfZoom === 'tap' ? [
      { a: 19750, b: 20170, fill: 'rgba(34,197,94,0.16)',   lbl: 'LED_N ติดค้าง (S6)' },
      { a: 20170, b: 20190, fill: 'rgba(245,158,11,0.40)',  lbl: '⚡ แตะสั้น 20170–20190ns' },
      { a: 20190, b: 21200, fill: 'rgba(34,197,94,0.16)',   lbl: 'ไม่มี PULSE → LED_N ยังติดค้าง!' }
    ] : [
      { a: 200,  b: 1750, fill: 'rgba(59,130,246,0.10)',  lbl: 'ส่ง C (— • — •)' },
      { a: 2550, b: 3150, fill: 'rgba(59,130,246,0.25)',  lbl: 'LED_C ค้างถึง 3150ns' },
      { a: 3150, b: 3400, fill: 'rgba(245,158,11,0.24)',  lbl: '⚡ ดับ 3150ns (S7→S1)' },
      { a: 4250, b: 5050, fill: 'rgba(34,197,94,0.24)',   lbl: 'LED_N ค้างถึง 5050ns' },
      { a: 5050, b: 5300, fill: 'rgba(245,158,11,0.24)',  lbl: '⚡ ดับ 5050ns (S6→S5)' }
    ];

    for (const z of zones) {
      if (z.b <= minT || z.a >= maxT) continue;
      const xA = sx(z.a), xB = sx(z.b);
      out.push(`<rect x="${xA}" y="${topPad - 22}" width="${Math.max(4, xB - xA)}" height="${H - topPad - 10}" fill="${z.fill}"/>`);
      if (z.lbl) {
        out.push(`<text x="${(xA + xB) / 2}" y="${topPad - 8}" fill="#e2e8f0" font-size="10.5" font-weight="700" text-anchor="middle">${z.lbl}</text>`);
      }
    }

    const stepT = currentVwfZoom === 'full' ? 2000 : (currentVwfZoom === 'tap' ? 250 : 500);
    for (let t = minT; t <= maxT; t += stepT) {
      const x = sx(t);
      out.push(`<line x1="${x}" y1="${topPad - 2}" x2="${x}" y2="${H - 26}" stroke="#1e293b" stroke-width="1"/>`);
      out.push(`<text x="${x}" y="${H - 10}" fill="#94a3b8" font-size="10" text-anchor="middle">${t}ns</text>`);
    }

    channels.forEach((ch, idx) => {
      const yBase = topPad + idx * rowH;
      const yHi = yBase + 6, yLo = yBase + rowH - 7;
      out.push(`<line x1="${leftPad}" y1="${yBase + rowH}" x2="${W - rightPad}" y2="${yBase + rowH}" stroke="#1e293b" stroke-width="1"/>`);
      out.push(`<text x="${leftPad - 10}" y="${yBase + rowH / 2 + 4}" fill="${ch.color}" font-size="11" font-weight="700" text-anchor="end">${ch.label}</text>`);

      const segs = data.realVwf[ch.key] || [];
      let pts = [];
      let prevY = null;
      for (const [t0, t1, lv] of segs) {
        if (t1 <= minT || t0 >= maxT) continue;
        const x0 = sx(Math.max(t0, minT)), x1 = sx(Math.min(t1, maxT));
        const y = lv ? yHi : yLo;
        if (prevY !== null && prevY !== y) pts.push(`${x0.toFixed(1)},${y}`);
        pts.push(`${x0.toFixed(1)},${y}`, `${x1.toFixed(1)},${y}`);
        prevY = y;
      }
      if (pts.length) {
        out.push(`<polyline fill="none" stroke="${ch.color}" stroke-width="${ch.key === 'CLK' ? 1.0 : 2.2}" points="${pts.join(' ')}"/>`);
      }
    });

    const markers = currentVwfZoom === 'full' ? [
      { t: 3150, col: '#f59e0b' },
      { t: 5050, col: '#f59e0b' },
      { t: 15000, col: '#f43f5e' },
      { t: 20180, col: '#22c55e' }
    ] : currentVwfZoom === 'tap' ? [
      { t: 19750, col: '#4ade80' },
      { t: 20150, col: '#64748b' },
      { t: 20170, col: '#f59e0b' },
      { t: 20190, col: '#f59e0b' },
      { t: 20250, col: '#64748b' }
    ] : [
      { t: 2450, col: '#a78bfa' },
      { t: 2550, col: '#60a5fa' },
      { t: 2700, col: '#94a3b8' },
      { t: 3100, col: '#f59e0b' },
      { t: 3150, col: '#2dd4bf' },
      { t: 4150, col: '#a78bfa' },
      { t: 4250, col: '#4ade80' },
      { t: 5000, col: '#f59e0b' },
      { t: 5050, col: '#2dd4bf' }
    ];
    for (const mk of markers) {
      const x = sx(mk.t);
      out.push(`<line x1="${x}" y1="${topPad}" x2="${x}" y2="${H - 26}" stroke="${mk.col}" stroke-width="1.6" stroke-dasharray="5 4"/>`);
    }

    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = out.join('\n');
  }

  // ==========================================================================
  // DIP IC PINOUT SVGs (LAGUS3 Pure Moore — 6 IC PACKAGES)
  // ==========================================================================
  function makeDipSvg(chipName, leftPins, rightPins, highlights) {
    const n = leftPins.length;
    const rowH = 19, bodyX = 86, bodyW = 116, topY = 18;
    const H = topY + n * rowH + 14, W = 288;
    let out = [`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">`];
    out.push(`<rect x="${bodyX}" y="${topY}" width="${bodyW}" height="${n * rowH}" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>`);
    out.push(`<path d="M ${bodyX + bodyW / 2 - 12} ${topY} A 12 12 0 0 0 ${bodyX + bodyW / 2 + 12} ${topY}" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>`);
    out.push(`<text x="${bodyX + bodyW / 2}" y="${topY + n * rowH / 2 + 4}" fill="#e2e8f0" font-size="13" font-weight="800" text-anchor="middle">${esc(chipName)}</text>`);
    leftPins.forEach((lbl, i) => {
      const pinNo = i + 1;
      const y = topY + i * rowH + rowH / 2;
      const hi = highlights[pinNo];
      const pCol = hi === 'vcc' ? '#dc2626' : hi === 'gnd' ? '#334155' : hi === 'warn' ? '#d97706' : '#0f172a';
      out.push(`<rect x="${bodyX - 14}" y="${y - 4}" width="14" height="8" fill="#cbd5e1" stroke="#64748b"/>`);
      out.push(`<text x="${bodyX + 6}" y="${y + 4}" fill="#94a3b8" font-size="9.5" font-weight="700">${pinNo}</text>`);
      out.push(`<text x="${bodyX - 18}" y="${y + 4}" fill="${pCol}" font-size="10" font-weight="${hi ? 800 : 600}" text-anchor="end">${esc(lbl)}</text>`);
    });
    rightPins.forEach((lbl, i) => {
      const pinNo = 2 * n - i;
      const y = topY + i * rowH + rowH / 2;
      const hi = highlights[pinNo];
      const pCol = hi === 'vcc' ? '#dc2626' : hi === 'gnd' ? '#334155' : hi === 'warn' ? '#d97706' : '#0f172a';
      out.push(`<rect x="${bodyX + bodyW}" y="${y - 4}" width="14" height="8" fill="#cbd5e1" stroke="#64748b"/>`);
      out.push(`<text x="${bodyX + bodyW - 6}" y="${y + 4}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="end">${pinNo}</text>`);
      out.push(`<text x="${bodyX + bodyW + 18}" y="${y + 4}" fill="${pCol}" font-size="10" font-weight="${hi ? 800 : 600}" text-anchor="start">${esc(lbl)}</text>`);
    });
    out.push('</svg>');
    return out.join('');
  }

  function renderPinouts() {
    const grid = document.getElementById('woner-pinout-grid');
    if (!grid) return;
    const chips = [
      {
        name: '74LS138 (STATE_DECODER)', sub: '3-to-8 Decoder (16-Pin) — G1=VCC, G2A/B=GND (Y6′→S6=LED_N, Y7′→S7=LED_C)',
        left: ['A (Q0)', 'B (Q1)', 'C (Q2)', 'G2A′ (GND)', 'G2B′ (GND)', 'G1 (VCC!)', 'Y7′ (S7→LED_C)', 'GND'],
        right: ['VCC (+5V)', 'Y0′ (S0)', 'Y1′ (S1/S1_NOT)', 'Y2′ (S2)', 'Y3′ (S3)', 'Y4′ (S4)', 'Y5′ (S5)', 'Y6′ (S6→LED_N)'],
        hi: { 16: 'vcc', 8: 'gnd', 6: 'warn', 4: 'warn', 5: 'warn', 7: 'warn', 9: 'warn' }
      },
      {
        name: '74LS74A (RX_FF)', sub: 'Dual D-FF (14-Pin) — ฝั่ง 1: จำ MORSE_PREV • ฝั่ง 2: ไม่ใช้ (รวบขาเข้า→VCC)',
        left: ['1CLR′ (VCC)', '1D (Morse_In)', '1CLK (CLK)', '1PRE′ (VCC)', '1Q (PREV)', '1Q′ (ไม่ใช้)', 'GND'],
        right: ['VCC (+5V)', '2CLR′ (VCC)', '2D (VCC)', '2CLK (VCC)', '2PRE′ (VCC)', '2Q (ไม่ใช้)', '2Q′ (ไม่ใช้)'],
        hi: { 14: 'vcc', 7: 'gnd', 2: 'warn', 5: 'warn' }
      },
      {
        name: '74LS161A (×2)', sub: '4-Bit Sync Counter (16-Pin) — PRESS_COUNT (QC=4 DASH) • PAUSE_COUNT (QD=8 END)',
        left: ['CLR′', 'CLK', 'A (GND)', 'B (GND)', 'C (GND)', 'D (GND)', 'ENP', 'GND'],
        right: ['VCC (+5V)', 'RCO', 'QA', 'QB', 'QC (DASH)', 'QD (PAUSE)', 'ENT', 'LOAD′ (VCC)'],
        hi: { 16: 'vcc', 8: 'gnd', 1: 'warn', 12: 'warn', 11: 'warn' }
      },
      {
        name: '74LS175 (STATE_FF)', sub: 'Quad D-FF (16-Pin) — State Register (Q2, Q1, Q0) + 4D ต่อ GND (1Q′–4Q′ เว้นว่าง)',
        left: ['CLR′ (RST_N)', '1Q (Q0)', '1Q′', '1D (D0)', '2D (D1)', '2Q′', '2Q (Q1)', 'GND'],
        right: ['VCC (+5V)', '4Q', '4Q′', '4D (GND!)', '3D (D2)', '3Q′', '3Q (Q2)', 'CLK'],
        hi: { 16: 'vcc', 8: 'gnd', 1: 'warn', 13: 'warn', 9: 'warn' }
      },
      {
        name: '74LS04 / 74HC14', sub: 'Hex Inverter / Schmitt Trigger (14-Pin) — 13 เกต: S0–S7, MORSE/DASH/PAUSE/X1/X0_NOT',
        left: ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND'],
        right: ['VCC (+5V)', '6A', '6Y', '5A', '5Y', '4A', '4Y'],
        hi: { 14: 'vcc', 7: 'gnd' }
      }
    ];
    grid.innerHTML = chips.map(c => `
      <div class="pinout-card">
        <h4>${esc(c.name)}</h4>
        <p>${esc(c.sub)}</p>
        ${makeDipSvg(c.name, c.left, c.right, c.hi)}
      </div>
    `).join('');
  }

  window.toggleAllQA = function (open) {
    document.querySelectorAll('.qa-item').forEach(item => {
      if (item.style.display !== 'none') item.classList.toggle('open', !!open);
    });
  };

  // ==========================================================================
  // INTERACTIVE SIGNAL & PORT GLOSSARY (TAB 4 — FULL NET + PIN SEARCH)
  // ==========================================================================
  let currentGlossaryCat = 'core';
  let cachedFullIndex = null;

  function getFullGlossaryIndex() {
    if (cachedFullIndex) return cachedFullIndex;
    const g = window.SIGNAL_GLOSSARY;
    if (!g || typeof g.buildFullIndex !== 'function') {
      return { pinEntries: [], internalEntries: [] };
    }
    cachedFullIndex = g.buildFullIndex(window.LAGUS3_DATA);
    return cachedFullIndex;
  }

  window.setGlossaryCat = function (cat) {
    currentGlossaryCat = cat || 'core';
    document.querySelectorAll('.glossary-cat-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.cat === currentGlossaryCat);
    });
    renderSignalGlossary();
  };

  window.filterSignalGlossary = function () {
    renderSignalGlossary();
  };

  window.focusGlossarySymbol = function (instName) {
    if (!instName) return;
    window.selectWonerInst(instName, true);
    const viewer = document.getElementById('woner-schematic-svg');
    if (viewer && typeof viewer.scrollIntoView === 'function') {
      viewer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  function renderSignalGlossary() {
    const tbody = document.getElementById('signal-glossary-tbody');
    const countEl = document.getElementById('signal-glossary-count');
    const g = window.SIGNAL_GLOSSARY;
    if (!tbody || !g || !g.entries) return;

    const { pinEntries, internalEntries } = getFullGlossaryIndex();
    const allEntries = [...g.entries, ...pinEntries, ...internalEntries];

    const input = document.getElementById('signal-glossary-search');
    const q = (input ? input.value : '').trim().toLowerCase();

    const catLabels = {
      main:     '<span class="g-pill g-pill-main">⏱️ หลัก / Stage 1</span>',
      fsm:      '<span class="g-pill g-pill-fsm">🧠 FSM / Pure Moore LED</span>',
      ports:    '<span class="g-pill g-pill-port">🔌 ขา IC (Port)</span>',
      pins:     '<span class="g-pill g-pill-pin">📌 พินโครงการ</span>',
      internal: '<span class="g-pill g-pill-int">🔗 สาย/ขาในผัง</span>'
    };

    const pool = (currentGlossaryCat === 'all' || (q && currentGlossaryCat === 'core'))
      ? allEntries
      : (currentGlossaryCat === 'core')
        ? g.entries
        : (currentGlossaryCat === 'pins')
          ? pinEntries
          : (currentGlossaryCat === 'internal')
            ? internalEntries
            : g.entries.filter(item => item.cat === currentGlossaryCat);

    const filtered = !q ? pool : pool.filter(item => {
      const hay = `${item.name} ${item.full} ${item.desc} ${item.route || ''} ${item.searchExtra || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (countEl) {
      if (q) {
        countEl.textContent = `พบ ${filtered.length} รายการ (ค้นหาครอบคลุมทั้งรายการหลัก ${g.entries.length} + พินโครงการ ${pinEntries.length} + สายและขาในผัง ${internalEntries.length} รายการ)`;
      } else {
        countEl.textContent = `แสดง ${filtered.length} รายการ (คลังค้นหา LAGUS3 ทั้งหมด ${allEntries.length} รายการ: หลัก ${g.entries.length} • พินโครงการ ${pinEntries.length} • เน็ต/ขาในผัง ${internalEntries.length})`;
      }
    }

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#64748b;padding:1rem;">ไม่พบชื่อสัญญาณหรือขาที่ค้นหา — ลองพิมพ์เช่น <code>PULSE</code>, <code>PAUSE_NOT</code>, <code>S1_NOT</code>, <code>LED_N</code>, <code>IN_10</code>, <code>DASH_NOT</code> หรือ <code>PIN:LED_C</code></td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      const btn = item.focus
        ? `<button type="button" class="glossary-jump-btn" onclick="window.focusGlossarySymbol('${esc(item.focus)}')">ดูในผัง ↑</button>`
        : '';
      const routeHtml = item.route ? `<div class="g-route"><strong>เส้นทาง:</strong> <code>${esc(item.route)}</code></div>` : '';
      return `<tr>
        <td class="g-col-name"><code>${esc(item.name)}</code><div style="margin-top:4px;">${catLabels[item.cat] || ''}</div></td>
        <td class="g-col-full"><strong>${esc(item.full)}</strong></td>
        <td class="g-col-desc">${esc(item.desc)} ${btn}${routeHtml}</td>
      </tr>`;
    }).join('');
  }

  // ==========================================================================
  // COMPLETE 55-SYMBOL GATE & FLIP-FLOP MASTER TABLE IN TAB 4
  // ==========================================================================
  function renderAllSymbolsTable() {
    const tbody = document.getElementById('all-symbols-tbody');
    const data = getActiveData();
    const g = window.SIGNAL_GLOSSARY;
    if (!tbody || !data || !data.symbols) return;

    const zoneBadge = {
      stage1: '<span class="badge badge-blue">Stage 1 (ขวา)</span>',
      decode: '<span class="badge badge-slate">Decoder / Input</span>',
      fsm:    '<span class="badge badge-amber">Core IC</span>',
      d0:     '<span class="badge badge-green">บล็อก D0</span>',
      d1:     '<span class="badge badge-blue">บล็อก D1</span>',
      d2:     '<span class="badge badge-slate">บล็อก D2</span>',
      out:    '<span class="badge badge-green">Pure Moore LED</span>',
      power:  '<span class="badge badge-slate">Power</span>'
    };

    const order = ['stage1', 'fsm', 'decode', 'out', 'd0', 'd1', 'd2', 'power'];
    const sorted = [...data.symbols].sort((a, b) => {
      const oa = order.indexOf(a.zone), ob = order.indexOf(b.zone);
      if (oa !== ob) return (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob);
      return a.inst.localeCompare(b.inst);
    });

    tbody.innerHTML = sorted.map((s, idx) => {
      const connStr = Object.entries(s.conns || {})
        .filter(([, n]) => n !== 'UNCONNECTED')
        .map(([p, n]) => `<code>${esc(p)}=${esc(n)}</code>`)
        .join(', ');
      return `<tr>
        <td class="center mono">${idx + 1}</td>
        <td><strong><code>${esc(s.inst)}</code></strong><div style="margin-top:3px;">${zoneBadge[s.zone] || ''}</div></td>
        <td class="center mono"><strong>${esc(s.type)}</strong></td>
        <td style="font-size:0.82rem;"><strong>${esc(s.title)}</strong><br><span style="color:#475569;">${esc(s.desc)}</span></td>
        <td style="font-size:0.76rem; line-height:1.5;">${connStr || '—'} <button type="button" class="glossary-jump-btn" onclick="window.focusGlossarySymbol('${esc(s.inst)}')">ชี้ในผัง ↑</button></td>
      </tr>`;
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('woner-symbol-picker');
    if (picker && getActiveData()) {
      for (const s of [...getActiveData().symbols].sort((a, b) => a.inst.localeCompare(b.inst))) {
        picker.add(new Option(s.inst + ' (' + s.type + ')', s.inst));
      }
      picker.addEventListener('change', () => window.selectWonerInst(picker.value, true));
    }
    renderSchematic('full');
    window.selectWonerInst('STATE_DECODER');
    renderSignalGlossary();
    renderAllSymbolsTable();
    renderRealVwf();
    renderPinouts();
  });
})();

window.openImgLightbox = function (src, alt) {
  let lb = document.getElementById('img-lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'img-lightbox';
    lb.className = 'lightbox-backdrop';
    lb.innerHTML = '<button class="lightbox-close" onclick="this.parentElement.classList.remove(\'open\')">×</button><img id="img-lightbox-pic" src="" alt="" />';
    lb.addEventListener('click', e => { if (e.target === lb) lb.classList.remove('open'); });
    document.body.appendChild(lb);
  }
  const pic = document.getElementById('img-lightbox-pic');
  pic.src = src; pic.alt = alt || '';
  lb.classList.add('open');
};
