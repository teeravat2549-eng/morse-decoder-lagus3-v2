// ============================================================================
// Morse Code Decoder (C & N, ID **92 -> 92 mod 50 = 42) — Pure Moore Engine
// Synchronized with D:\LAGUS3_Edit\LAGUS3.bdf (56 Symbols, 11 Pins, 10 ALMs)
// ============================================================================

const STATES = [
  { id: 0, name: 'S0', bits: '000', desc: 'IDLE (เริ่มต้น)', seq: '—', ledN: 0, ledC: 0 },
  { id: 1, name: 'S1', bits: '001', desc: 'รับ —', seq: '—', ledN: 0, ledC: 0 },
  { id: 2, name: 'S2', bits: '010', desc: 'รับ — • (รอ END เพื่อ N หรือ — เพื่อ C)', seq: '— •', ledN: 0, ledC: 0 },
  { id: 3, name: 'S3', bits: '011', desc: 'รับ — • —', seq: '— • —', ledN: 0, ledC: 0 },
  { id: 4, name: 'S4', bits: '100', desc: 'รับ — • — • (รอ END เพื่อ C)', seq: '— • — •', ledN: 0, ledC: 0 },
  { id: 5, name: 'S5', bits: '101', desc: 'TRAP / ERROR (รอ END)', seq: 'ERR', ledN: 0, ledC: 0 },
  { id: 6, name: 'S6', bits: '110', desc: 'LATCHED LED_N (ตัว N)', seq: 'N ✓', ledN: 1, ledC: 0 },
  { id: 7, name: 'S7', bits: '111', desc: 'LATCHED LED_C (ตัว C)', seq: 'C ✓', ledN: 0, ledC: 1 }
];

const SYMBOLS = [
  { code: 0, bits: '00', name: 'WAIT', short: 'W' },
  { code: 1, bits: '01', name: 'DOT (•)', short: '•' },
  { code: 2, bits: '10', name: 'DASH (—)', short: '—' },
  { code: 3, bits: '11', name: 'END', short: 'END' }
];

// Ground-truth Transition Table (Core 32/32)
const NEXT_STATE = [
  [0, 5, 1, 0], // S0
  [1, 2, 5, 0], // S1
  [2, 5, 3, 6], // S2
  [3, 4, 5, 0], // S3
  [4, 5, 5, 7], // S4
  [5, 5, 5, 0], // S5 (TRAP)
  [6, 5, 1, 6], // S6 (LED_N = 1)
  [7, 5, 1, 7]  // S7 (LED_C = 1)
];

// Verified Quine-McCluskey Minimized Equations (Patterns over Q2,Q1,Q0,X1,X0)
const KMAP_FUNCS = {
  D2: {
    title: "D2 = Q2·X1' + Q0'·X1'·X0 + Q1·X1'·X0 + Q1·Q0'·X0 + Q2·Q1·X0 + Q2·Q0'·X0 + Q2·Q1'·X0' + Q2'·Q0·X1·X0'",
    bit: 2,
    terms: [
      { label: "Q2·X1'", pat: '1--0-', why: 'ชั้น Q2=1 (S4–S7) เมื่อรับ WAIT (00) หรือ DOT (01) ล้วนไป S4/S5/S6/S7 ซึ่ง D2=1 ทั้ง 8 ช่อง' },
      { label: "Q0'·X1'·X0", pat: '--001', why: 'เมื่อรับ DOT (01) จากสถานะเลขคู่ S0, S2, S4, S6 จะไป S5 (101) ทั้งหมด → D2=1 (ข้ามชั้น Q2=0,1)' },
      { label: "Q1·X1'·X0", pat: '-1-01', why: 'เมื่อรับ DOT (01) จาก S2, S3, S6, S7 จะไป S4/S5 (100/101) → D2=1' },
      { label: "Q1·Q0'·X0", pat: '-10-1', why: 'สถานะ S2 และ S6 เมื่อรับ DOT (01→S5) หรือ END (11→S6) ล้วนมี D2=1' },
      { label: "Q2·Q1·X0", pat: '11--1', why: 'สถานะค้างไฟ S6, S7 เมื่อรับ DOT (01→S5) หรือ END (11→ค้าง S6/S7) ล้วนมี D2=1' },
      { label: "Q2·Q0'·X0", pat: '1-0-1', why: 'สถานะ S4, S6 เมื่อรับ DOT (01→S5) หรือ END (11→S7/S6) ล้วนมี D2=1' },
      { label: "Q2·Q1'·X0'", pat: '10--0', why: 'สถานะ S4, S5 เมื่อรับ WAIT (00) หรือ DASH (10→S5) ล้วนมี D2=1' },
      { label: "Q2'·Q0·X1·X0'", pat: '0-110', why: 'สถานะ S1, S3 เมื่อรับ DASH (10) จะผิดลำดับเข้า S5 (101) → D2=1' }
    ]
  },
  D1: {
    title: "D1 = Q1·X1'·X0' + Q2'·Q1·Q0'·X1 + Q2·Q1·X1·X0 + Q2·Q0'·X1·X0 + Q2'·Q1'·Q0·X1'·X0",
    bit: 1,
    terms: [
      { label: "Q1·X1'·X0'", pat: '-1-00', why: 'เมื่อรับ WAIT (00) สถานะที่ Q1=1 อยู่แล้ว (S2, S3, S6, S7) จะคงค่า D1=1 ไว้' },
      { label: "Q2'·Q1·Q0'·X1", pat: '0101-', why: 'ที่ S2 (010) เมื่อรับ DASH (10→S3=011) หรือ END (11→S6=110) ต่างก็ไปสถานะที่ D1=1' },
      { label: "Q2·Q1·X1·X0", pat: '11-11', why: 'ที่ S6, S7 เมื่อรับ END (11) จะค้างไฟเดิม (110/111) → D1=1' },
      { label: "Q2·Q0'·X1·X0", pat: '1-011', why: 'ที่ S4 (100) และ S6 (110) เมื่อรับ END (11) จะไป/ค้าง S7 (111) / S6 (110) → D1=1' },
      { label: "Q2'·Q1'·Q0·X1'·X0", pat: '00101', why: 'ช่องเดี่ยว m5: ที่ S1 (001) รับ DOT (01) ก้าวไป S2 (010) ซึ่งเป็นกรณีเดียวของ DOT ที่ D1=1' }
    ]
  },
  D0: {
    title: "D0 = X1·X0' + Q0·X0' + Q0'·X1'·X0 + Q2·X1'·X0 + Q2·Q1'·Q0'·X0 + Q2·Q1·Q0",
    bit: 0,
    terms: [
      { label: "X1·X0'", pat: '---10', why: 'กลุ่มใหญ่ 8 ช่อง (ข้ามทั้ง 2 ชั้น!): เมื่อรับ DASH (10) ไม่ว่าจะอยู่ S0–S7 จะไป S1/S3/S5 ซึ่งลงท้าย 1 (D0=1) ทั้งหมด!' },
      { label: "Q0·X0'", pat: '--1-0', why: 'กลุ่มใหญ่ 8 ช่อง: สถานะเลขคี่ (Q0=1) เมื่อรับ WAIT (00) หรือ DASH (10) จะได้ D0=1 เสมอ' },
      { label: "Q0'·X1'·X0", pat: '--001', why: 'สถานะเลขคู่ (S0, S2, S4, S6) รับ DOT (01) ไป S5 (101) → D0=1 (แชร์เกตกับ D2 ได้!)' },
      { label: "Q2·X1'·X0", pat: '1--01', why: 'ชั้น Q2=1 (S4–S7) รับ DOT (01) ไป S5 (101) ทั้งหมด → D0=1' },
      { label: "Q2·Q1'·Q0'·X0", pat: '100-1', why: 'ที่ S4 (100) รับ DOT (01→S5=101) หรือ END (11→S7=111) ต่างก็ได้ D0=1' },
      { label: "Q2·Q1·Q0", pat: '111--', why: 'ที่ S7 (111) ไม่ว่ารับอินพุตใด (00→S7, 01→S5, 10→S1, 11→S7) ล้วนลงท้าย 1 (D0=1) และใช้เป็น LED_C ได้เลย!' }
    ]
  },
  LED_N: {
    title: "LED_N = S6 = Q2 · Q1 · Q0'  (Pure Moore Output — ต่อตรงจาก S6 ไม่ผ่านเกตกั้น)",
    bit: -1,
    terms: [{ label: "Q2·Q1·Q0'", pat: '110--', why: 'ติดค้างเป็น 1 เฉพาะเมื่อ Present State = S6 (110) เท่านั้น ไม่ว่าอินพุต X1X0 จะเป็นอะไร — ดับทันทีเมื่อ FSM เปลี่ยนออกจาก S6 ที่ขอบขาขึ้น Clock!' }]
  },
  LED_C: {
    title: "LED_C = S7 = Q2 · Q1 · Q0  (Pure Moore Output — ต่อตรงจาก S7 ไม่ผ่านเกตกั้น)",
    bit: -2,
    terms: [{ label: "Q2·Q1·Q0", pat: '111--', why: 'ติดค้างเป็น 1 เฉพาะเมื่อ Present State = S7 (111) เท่านั้น ไม่ว่าอินพุต X1X0 จะเป็นอะไร — ดับทันทีเมื่อ FSM เปลี่ยนออกจาก S7 ที่ขอบขาขึ้น Clock!' }]
  }
};

function matchesPattern(pat, m) {
  const b = m.toString(2).padStart(5, '0');
  for (let i = 0; i < 5; i++) {
    if (pat[i] !== '-' && pat[i] !== b[i]) return false;
  }
  return true;
}

function evalFunc(fnKey, s, x) {
  const m = (s << 2) | x;
  return KMAP_FUNCS[fnKey].terms.some(t => matchesPattern(t.pat, m)) ? 1 : 0;
}

function runSelfAudit() {
  let ok = 0;
  for (let s = 0; s < 8; s++) {
    for (let x = 0; x < 4; x++) {
      const ns = NEXT_STATE[s][x];
      const d2 = evalFunc('D2', s, x);
      const d1 = evalFunc('D1', s, x);
      const d0 = evalFunc('D0', s, x);
      const computed = (d2 << 2) | (d1 << 1) | d0;
      if (computed === ns &&
          evalFunc('LED_N', s, x) === STATES[s].ledN &&
          evalFunc('LED_C', s, x) === STATES[s].ledC) ok++;
    }
  }
  document.querySelectorAll('[data-audit-rows]').forEach(el => {
    el.textContent = `${ok} / 32`;
  });
}

// ============================================================================
// TABS
// ============================================================================
function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const panel = document.getElementById(tabId);
  if (panel) panel.classList.add('active');
  const btn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
  if (btn) btn.classList.add('active');
  if (tabId === 'tab-sim') drawLiveWaveform();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ============================================================================
// STUDENT ID TABLE (00-49)
// ============================================================================
const ID_ASSIGNMENTS = [
  ['00','F, S','• • — • & • • •'], ['01','D, O','— • • & — — —'], ['02','C, D','— • — • & — • •'], ['03','G, O','— — • & — — —'], ['04','B, N','— • • • & — •'],
  ['05','R, S','• — • & • • •'], ['06','G, K','— — • & — • —'], ['07','F, I','• • — • & • •'], ['08','I, J','• • & • — — —'], ['09','B, K','— • • • & — • —'],
  ['10','I, P','• • & • — — •'], ['11','C, Y','— • — • & — • — —'], ['12','G, Q','— — • & — — • —'], ['13','B, D','— • • • & — • •'], ['14','N, Q','— • & — — • —'],
  ['15','M, Y','— — & — • — —'], ['16','F, U','• • — • & • • —'], ['17','D, Y','— • • & — • — —'], ['18','K, X','— • — & — • • —'], ['19','A, J','• — & • — — —'],
  ['20','P, R','• — — • & • — •'], ['21','B, X','— • • • & — • • —'], ['22','J, R','• — — — & • — •'], ['23','U, V','• • — & • • • —'], ['24','O, Q','— — — & — — • —'],
  ['25','I, L','• • & • — • •'], ['26','H, V','• • • • & • • • —'], ['27','C, M','— • — • & — —'], ['28','D, G','— • • & — — •'], ['29','O, Z','— — — & — — • •'],
  ['30','R, U','• — • & • • —'], ['31','L, W','• — • • & • — —'], ['32','J, P','• — — — & • — — •'], ['33','Q, Z','— — • — & — — • •'], ['34','A, F','• — & • • — •'],
  ['35','U, W','• • — & • — —'], ['36','S, W','• • • & • — —'], ['37','A, P','• — & • — — •'], ['38','H, U','• • • • & • • —'], ['39','M, X','— — & — • • —'],
  ['40','C, K','— • — • & — • —'], ['41','K, O','— • — & — — —'], ['42','C, N','— • — • & — •'], ['43','D, X','— • • & — • • —'], ['44','A, H','• — & • • • •'],
  ['45','A, V','• — & • • • —'], ['46','B, M','— • • • & — —'], ['47','A, L','• — & • — • •'], ['48','D, K','— • • & — • —'], ['49','N, Z','— • & — — • •']
];

function initIdTable() {
  const tbody = document.querySelector('#id-table tbody');
  if (!tbody) return;
  for (let i = 0; i < 25; i++) {
    const L = ID_ASSIGNMENTS[i];
    const R = ID_ASSIGNMENTS[i + 25];
    const tr = document.createElement('tr');
    const hiR = R[0] === '42' ? ' style="background:#fef08a; font-weight:700;"' : '';
    tr.innerHTML = `<td class="mono">${L[0]}</td><td>${L[1]}</td><td>${L[2]}</td><td class="mono"${hiR}>${R[0]}</td><td${hiR}>${R[1]}</td><td${hiR}>${R[2]}</td>`;
    tbody.appendChild(tr);
  }
  const inp = document.getElementById('id-input');
  const res = document.getElementById('id-result');
  if (inp && res) {
    inp.addEventListener('input', () => {
      let v = parseInt(inp.value, 10);
      if (isNaN(v) || v < 0) v = 0;
      if (v > 99) v = 99;
      const mod = v % 50;
      const row = ID_ASSIGNMENTS[mod];
      res.textContent = `${String(v).padStart(2,'0')} mod 50 = ${row[0]} → ${row[1]} (${row[2]})`;
    });
  }
}

// ============================================================================
// LIVE SIMULATOR & WAVEFORM (PURE MOORE FSM)
// ============================================================================
let curState = 0;
let clkCount = 0;
let history = [{ clk: 0, x: 0, state: 0, rx: 0, label: 'RST' }];
let presetTimer = null;

function updateSimUI() {
  const st = STATES[curState];
  document.getElementById('sim-state-name').textContent = `${st.name} (${st.desc})`;
  document.getElementById('sim-state-bits').textContent =
    `Q2 Q1 Q0 = ${st.bits.split('').join(' ')} | Seq: ${st.seq}`;

  const bN = document.getElementById('led-n-bulb');
  const bC = document.getElementById('led-c-bulb');
  const bT = document.getElementById('led-trap-bulb');
  bN.className = 'led-bulb' + (st.ledN ? ' on-n' : '');
  bC.className = 'led-bulb' + (st.ledC ? ' on-c' : '');
  bT.className = 'led-bulb' + (curState === 5 ? ' on-trap' : '');

  document.getElementById('led-n-val').textContent = st.ledN ? 'ON (1) — LATCHED (S6)' : 'OFF (0)';
  document.getElementById('led-c-val').textContent = st.ledC ? 'ON (1) — LATCHED (S7)' : 'OFF (0)';
  document.getElementById('led-trap-val').textContent = curState === 5 ? 'TRAPPED (Wait END)' : 'NORMAL';

  document.querySelectorAll('.fsm-node').forEach(n => n.classList.remove('active'));
  const activeNode = document.getElementById(`node-${curState}`);
  if (activeNode) activeNode.classList.add('active');

  drawLiveWaveform();
}

function appendLog(msg) {
  const el = document.getElementById('sim-log');
  if (!el) return;
  const entry = document.createElement('div');
  entry.innerHTML = msg;
  el.prepend(entry);
  while (el.childNodes.length > 60) el.lastChild.remove();
}

function simShortTapMiss() {
  useSymbolControls();
  recordMissedTap();
}

function recordMissedTap() {
  clkCount++;
  const st = STATES[curState];
  history.push({ clk: clkCount, x: 0, state: curState, rx: 0, label: 'TAP*' });
  if (history.length > 22) history.shift();
  appendLog(`[CLK ${clkCount}] <strong style="color:#0284c7;">แตะสั้นระหว่างขอบ Clock (20,170–20,190 ns)</strong> : ไม่ถูกจับที่ขอบ Clock → ไม่มี <code>PULSE</code> → คงอยู่ <strong>${st.name}</strong> | LED_N=${st.ledN}, LED_C=${st.ledC} (ไฟเดิมยังติดค้าง!)`);
  updateSimUI();
}

function simStep(xCode) {
  useSymbolControls();
  clockStep(xCode);
}

function clockStep(xCode) {
  const prev = curState;
  const next = NEXT_STATE[prev][xCode];
  const isRx = (xCode === 1 || xCode === 2) ? 1 : 0;
  clkCount++;
  curState = next;
  history.push({ clk: clkCount, x: xCode, state: curState, rx: isRx, label: SYMBOLS[xCode].short });
  if (history.length > 22) history.shift();
  const sym = SYMBOLS[xCode];
  const st = STATES[curState];
  const clearNote = (isRx && (prev === 6 || prev === 7))
    ? ` <span style="color:#059669;font-weight:700;">[Pure Moore Auto-Clear: ขอบขาขึ้น Clock แรกที่รับ ${sym.name} → ย้ายไป ${st.name} และไฟเดิมดับพร้อมกันทันที!]</span>`
    : '';
  appendLog(`[CLK ${clkCount}] Input ${sym.bits} (${sym.name}) : ${STATES[prev].name} → <strong>${st.name} (${st.bits})</strong> | LED_N=${st.ledN}, LED_C=${st.ledC}${clearNote}`);
  updateSimUI();
}

function stopPreset() {
  clearInterval(presetTimer);
  presetTimer = null;
}

function useSymbolControls() {
  stopPreset();
  clearTimeout(keyTimer);
  keyTimer = null;
  keyHeld = false;
  previousHigh = false;
  pressCount = 0;
  pauseCount = 0;
  activePointerId = null;
  stopBeep();
  const btn = document.getElementById('morse-key-btn');
  if (btn) btn.classList.remove('pressed');
  const meter = document.getElementById('key-meter');
  if (meter) meter.style.width = '0%';
  const status = document.getElementById('key-status');
  if (status) status.textContent = 'พร้อมรับสัญญาณที่ Clock 4 Hz';
}

function simReset() {
  stopPreset();
  if (keyTimer !== null) advanceKeyClock();
  curState = 0;
  const x = keyTimer !== null || pauseCount === 8 ? keyInputCode() : history[history.length - 1].x;
  history.push({ clk: clkCount, x, state: 0, rx: x === 1 || x === 2, label: 'RST' });
  if (history.length > 22) history.shift();
  appendLog(`[หลัง CLK ${clkCount}] <strong>RST_N=0</strong> → S0 (000), LED_N=0, LED_C=0 ทันที • ปล่อย RST_N กลับเป็น 1 ตัวนับ Stage 1 ทำงานต่อ`);
  updateSimUI();
}

function clearWaveform() {
  useSymbolControls();
  curState = 0;
  clkCount = 0;
  history = [{ clk: 0, x: 0, state: 0, rx: 0, label: 'RST' }];
  document.getElementById('sim-log').innerHTML = '[CLK 0] Master Reset → State S0 (000), LED_N=0, LED_C=0';
  updateSimUI();
}

function runPreset(code) {
  clearWaveform();
  const seqs = {
    a: [2, 1, 3, 0],
    b: [2, 1, 2, 1, 3, 0],
    c: [2, 1, 3, 0, 'TAP', 0, 3, 0],
    d: [2, 1, 3, 0, 2, 1, 2, 1, 3],
    e: [2, 3, 1, 3, 2, 1, 2, 1, 1, 3]
  };
  const steps = seqs[code] || [];
  let idx = 0;
  presetTimer = setInterval(() => {
    if (idx >= steps.length) {
      clearInterval(presetTimer);
      presetTimer = null;
      return;
    }
    const item = steps[idx++];
    if (item === 'TAP') recordMissedTap();
    else clockStep(item);
  }, 600);
}

function drawLiveWaveform() {
  const canvas = document.getElementById('live-waveform');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);

  const signals = [
    { name: 'PULSE', color: '#f59e0b', get: h => h.rx ? 1 : 0 },
    { name: 'X1', color: '#38bdf8', get: h => (h.x >> 1) & 1 },
    { name: 'X0', color: '#818cf8', get: h => h.x & 1 },
    { name: 'Q2', color: '#facc15', get: h => (h.state >> 2) & 1 },
    { name: 'Q1', color: '#fb923c', get: h => (h.state >> 1) & 1 },
    { name: 'Q0', color: '#f472b6', get: h => h.state & 1 },
    { name: 'LED_N', color: '#10b981', get: h => STATES[h.state].ledN },
    { name: 'LED_C', color: '#0ea5e9', get: h => STATES[h.state].ledC }
  ];

  const leftPad = 72;
  const topPad = 24;
  const rowH = Math.floor((H - topPad - 18) / signals.length);
  const stepW = Math.min(64, Math.floor((W - leftPad - 20) / Math.max(history.length, 8)));

  ctx.font = '11px JetBrains Mono, monospace';
  history.forEach((h, i) => {
    const x = leftPad + i * stepW;
    if (h.rx) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(x, topPad - 8, stepW, H - topPad);
    }
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(x, topPad - 8); ctx.lineTo(x, H - 8); ctx.stroke();
    ctx.fillStyle = h.rx ? '#fbbf24' : (h.label === 'END' ? '#fbbf24' : '#94a3b8');
    ctx.fillText(h.label, x + 5, 15);
    ctx.fillStyle = '#64748b';
    ctx.fillText(STATES[h.state].name, x + 5, H - 3);
  });

  signals.forEach((sig, r) => {
    const yBase = topPad + r * rowH + Math.round(rowH * 0.72);
    const yHigh = yBase - Math.max(12, Math.round(rowH * 0.52));
    ctx.fillStyle = sig.color;
    ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillText(sig.name, 8, yBase - 2);

    ctx.strokeStyle = sig.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    history.forEach((h, i) => {
      const val = sig.get(h);
      const x1 = leftPad + i * stepW;
      const x2 = x1 + stepW;
      const y = val ? yHigh : yBase;
      if (i === 0) ctx.moveTo(x1, y);
      else ctx.lineTo(x1, y);
      ctx.lineTo(x2, y);
    });
    ctx.stroke();
  });
}

// ============================================================================
// REAL MORSE KEY (Hold Button or Spacebar + Web Audio 700Hz Beep)
// ============================================================================
let audioCtx = null, osc = null, gainNode = null;
const KEY_PERIOD_MS = 250;
let keyTimer = null, nextKeyEdge = 0;
let keyHeld = false, previousHigh = false;
let pressCount = 0, pauseCount = 0;

function keyInputCode() {
  if (keyHeld) return 0;
  if (previousHigh) return pressCount === 4 ? 2 : 1;
  return pauseCount === 8 ? 3 : 0;
}

function advanceKeyClock() {
  const now = performance.now();
  while (nextKeyEdge <= now && keyTimer !== null) {
    const x = keyInputCode();
    nextKeyEdge += KEY_PERIOD_MS;
    previousHigh = keyHeld;
    pressCount = keyHeld ? Math.min(4, pressCount + 1) : 0;
    pauseCount = keyHeld ? 0 : Math.min(8, pauseCount + 1);
    clockStep(x);
    const status = document.getElementById('key-status');
    if (keyHeld) {
      document.getElementById('key-meter').style.width = (pressCount * 25) + '%';
      status.textContent = `นับขอบขณะกด ${pressCount}/4 • ${pressCount === 4 ? 'DASH' : 'DOT'} เมื่อปล่อยแล้วถึงขอบถัดไป`;
    } else if (x === 3) {
      status.textContent = 'ขอบว่างที่ 9 • FSM รับ END (11) • PAUSE_COUNT ค้างที่ 8 จนกว่าจะกดปุ่ม';
      clearTimeout(keyTimer);
      keyTimer = null;
    } else {
      const decoded = x ? `FSM รับ ${SYMBOLS[x].name} • ` : '';
      status.textContent = `${decoded}PAUSE_COUNT = ${pauseCount}/8${pauseCount === 8 ? ' • QD=1 แล้ว FSM จะรับ END ที่ขอบถัดไป' : ''}`;
    }
  }
}

function scheduleKeyEdge() {
  keyTimer = setTimeout(() => {
    advanceKeyClock();
    if (keyTimer !== null) scheduleKeyEdge();
  }, Math.max(0, nextKeyEdge - performance.now()));
}

function startBeep() {
  if (!document.getElementById('sound-toggle').checked) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    osc = audioCtx.createOscillator();
    gainNode = audioCtx.createGain();
    osc.frequency.value = 700;
    gainNode.gain.value = 0.08;
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
  } catch (e) {}
}

function stopBeep() {
  try { if (osc) { osc.stop(); osc.disconnect(); osc = null; } } catch (e) {}
}

function onKeyStart() {
  if (keyHeld) return;
  stopPreset();
  if (keyTimer !== null) advanceKeyClock();
  if (keyTimer === null) {
    nextKeyEdge = (Math.floor(performance.now() / KEY_PERIOD_MS) + 1) * KEY_PERIOD_MS;
    scheduleKeyEdge();
  }
  keyHeld = true;
  pauseCount = 0;
  document.getElementById('morse-key-btn').classList.add('pressed');
  document.getElementById('key-status').textContent = 'กำลังกด • รอขอบขาขึ้น Clock';
  startBeep();
}

function onKeyEnd() {
  if (!keyHeld) return;
  advanceKeyClock();
  keyHeld = false;
  stopBeep();
  document.getElementById('morse-key-btn').classList.remove('pressed');
  document.getElementById('key-meter').style.width = '0%';
  document.getElementById('key-status').textContent = previousHigh
    ? `ปล่อยปุ่ม • PULSE=1 • รอ FSM รับ ${SYMBOLS[keyInputCode()].name} ที่ขอบขาขึ้นถัดไป`
    : 'กดและปล่อยระหว่างขอบ Clock • PULSE=0 • คงสถานะเดิม';
}

let activePointerId = null;

function initMorseKey() {
  const btn = document.getElementById('morse-key-btn');
  if (!btn) return;
  btn.style.touchAction = 'none';

  btn.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    if (keyHeld || activePointerId !== null) return;
    e.preventDefault();
    activePointerId = e.pointerId;
    if (typeof btn.setPointerCapture === 'function') {
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    }
    onKeyStart();
  });

  btn.addEventListener('pointerup', e => {
    if (e.pointerId !== activePointerId) return;
    if (typeof btn.releasePointerCapture === 'function') {
      try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    activePointerId = null;
    onKeyEnd();
  });

  btn.addEventListener('pointercancel', e => {
    if (e.pointerId !== activePointerId) return;
    if (typeof btn.releasePointerCapture === 'function') {
      try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    activePointerId = null;
    onKeyEnd();
  });

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && document.getElementById('tab-sim').classList.contains('active') &&
        (document.activeElement === btn || document.activeElement.matches('[data-tab="tab-sim"]') ||
         !document.activeElement.matches('input, button, select, textarea, a'))) {
      e.preventDefault();
      if (!e.repeat) onKeyStart();
    }
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && activePointerId === null && keyHeld) {
      e.preventDefault();
      onKeyEnd();
    }
  });
  window.addEventListener('blur', () => {
    activePointerId = null;
    onKeyEnd();
  });
}

// ============================================================================
// TAB 3: TRUTH TABLE & INTERACTIVE 5-VAR K-MAP
// ============================================================================
function renderTruthTable(filterState = 'all') {
  const tbody = document.querySelector('#truth-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  for (let s = 0; s < 8; s++) {
    if (filterState !== 'all' && String(s) !== filterState) continue;
    for (let x = 0; x < 4; x++) {
      const ns = NEXT_STATE[s][x];
      const rowNum = (s << 2) | x;
      const st = STATES[s], nst = STATES[ns], sym = SYMBOLS[x];
      let note = '';
      if (x === 0) note = 'คงสถานะเดิม (Self-loop)';
      else if (s === 2 && x === 3) note = 'จับคู่ N สำเร็จ! → ค้างไฟ LED_N';
      else if (s === 4 && x === 3) note = 'จับคู่ C สำเร็จ! → ค้างไฟ LED_C';
      else if ((s === 6 || s === 7) && x === 3) note = 'ค้างไฟต่อ (Hold across END)';
      else if ((s === 6 || s === 7) && x === 2) note = 'Auto-Clear ที่ขอบ Clock → ดับไฟแล้วเริ่มตัวใหม่ที่ S1 (—)';
      else if ((s === 6 || s === 7) && x === 1) note = 'Auto-Clear ที่ขอบ Clock → ดับไฟแล้วไป TRAP (S5)';
      else if (ns === 5) note = 'ลำดับไม่ตรง/ยาวเกิน → เข้า TRAP (S5)';
      else if (x === 3 && ns === 0) note = 'จบตัวอักษรไม่ครบ/ล้าง TRAP → กลับ S0';
      else note = `ก้าวต่อในเส้นทางหลัก → ${nst.name} (${nst.seq})`;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="center mono">${rowNum}</td>
        <td><strong>${st.name}</strong></td>
        <td class="center mono">${st.bits}</td>
        <td class="center mono">${sym.bits}</td>
        <td>${sym.name}</td>
        <td><strong>${nst.name}</strong></td>
        <td class="center mono" style="color:var(--primary); font-weight:700;">${nst.bits}</td>
        <td class="center">${st.ledN ? '<span class="badge badge-green">1</span>' : '0'}</td>
        <td class="center">${st.ledC ? '<span class="badge badge-blue">1</span>' : '0'}</td>
        <td style="font-size:0.83rem; color:var(--text-muted);">${note}</td>`;
      tbody.appendChild(tr);
    }
  }
}

let activeKmapFn = 'D2';
let activeTermIdx = -1;

function renderKmap() {
  const cfg = KMAP_FUNCS[activeKmapFn];
  const termWhy = (activeTermIdx >= 0 && cfg.terms[activeTermIdx])
    ? `<div style="margin-top:8px; padding-top:8px; border-top:1px dashed #93c5fd; font-size:0.86rem; color:#1e3a8a;"><strong>💡 คำอธิบายเทอมที่เลือก (<code>${cfg.terms[activeTermIdx].label}</code>):</strong> ${cfg.terms[activeTermIdx].why}</div>`
    : `<div style="margin-top:6px; font-size:0.82rem; color:#475569;">คลิกปุ่มเทอมด้านล่างเพื่อไฮไลต์กลุ่มเซลล์สีเหลืองบน K-Map ทั้งสองชั้น พร้อมอ่านเหตุผลของเทอมนั้นครับ</div>`;

  document.getElementById('kmap-eq-box').innerHTML = `<strong>สมการลดรูป (${activeKmapFn}):</strong><br><code class="mono" style="font-size:0.95rem;">${cfg.title}</code>${termWhy}`;

  const bar = document.getElementById('kmap-terms-bar');
  bar.innerHTML = '<span style="font-size:0.84rem; font-weight:600; margin-right:6px;">คลิกเพื่อไฮไลต์กลุ่ม:</span>';
  cfg.terms.forEach((t, idx) => {
    const pill = document.createElement('button');
    pill.className = 'term-pill' + (idx === activeTermIdx ? ' active' : '');
    pill.textContent = t.label;
    pill.onclick = () => {
      activeTermIdx = activeTermIdx === idx ? -1 : idx;
      renderKmap();
    };
    bar.appendChild(pill);
  });

  const gray = ['00', '01', '11', '10'];
  [0, 1].forEach(q2 => {
    const tbl = document.getElementById(`kmap-q${q2}`);
    let html = `<thead><tr><th>Q1Q0 \\ X1X0</th>${gray.map(g => `<th>${g}</th>`).join('')}</tr></thead><tbody>`;
    gray.forEach(q10 => {
      const s = (q2 << 2) | parseInt(q10, 2);
      html += `<tr><th>${q10} (${STATES[s].name})</th>`;
      gray.forEach(x10 => {
        const x = parseInt(x10, 2);
        const m = (s << 2) | x;
        const val = evalFunc(activeKmapFn, s, x);
        const hi = activeTermIdx >= 0 && matchesPattern(cfg.terms[activeTermIdx].pat, m);
        html += `<td class="${val ? 'kmap-cell-1' : 'kmap-cell-0'}${hi ? ' kmap-cell-hi' : ''}">${val}<span class="kmap-minterm">m${m}</span></td>`;
      });
      html += '</tr>';
    });
    html += '</tbody>';
    tbl.innerHTML = html;
  });
}

document.querySelectorAll('.kmap-sel').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.kmap-sel').forEach(b => b.classList.remove('btn-primary'));
    btn.classList.add('btn-primary');
    activeKmapFn = btn.dataset.fn;
    activeTermIdx = -1;
    renderKmap();
  });
});

// ============================================================================
// TAB 5: VERILOG CODE POPULATE & COPY (Pure Moore — 100% Matched with LAGUS3!)
// ============================================================================
const VERILOG_RTL = `// ============================================================================
// Morse Code Decoder with Latching LED Indicators (Pure Moore FSM)
// Course  : Digital Circuit and Logic Design — Individual Mini Project
// Student : Last 2 Digits = 92  ->  92 mod 50 = 42
// Targets : N (— •) -> LED_N,  C (— • — •) -> LED_C
// Inputs  : X = 2'b00 (WAIT), 2'b01 (DOT), 2'b10 (DASH), 2'b11 (END > 2s)
// Reset   : Active-Low Asynchronous Master Reset (rst_n)
// ============================================================================

module morse_decoder_cn (
    input  wire       clk,
    input  wire       rst_n,   // Active-low async Master Reset
    input  wire [1:0] x,       // x[1]=X1, x[0]=X0 (00:WAIT, 01:DOT, 10:DASH, 11:END)
    output reg  [2:0] state,   // Current state Q2 Q1 Q0
    output wire       led_n,   // Pure Moore Latched LED for 'N' (S6 = 110)
    output wire       led_c,   // Pure Moore Latched LED for 'C' (S7 = 111)
    output wire       led_any  // Optional combined LED (led_n | led_c)
);

    localparam [2:0]
        S0_IDLE  = 3'b000,
        S1_D     = 3'b001, // —
        S2_DP    = 3'b010, // — •        (Prefix of C, candidate for N)
        S3_DPD   = 3'b011, // — • —
        S4_DPDP  = 3'b100, // — • — •    (Candidate for C)
        S5_TRAP  = 3'b101, // Error / Non-matching sequence trap
        S6_LED_N = 3'b110, // Latched LED_N = 1
        S7_LED_C = 3'b111; // Latched LED_C = 1

    // Minimized 5-Variable K-Map Next-State Equations (Verified 32/32 rows)
    wire q2 = state[2], q1 = state[1], q0 = state[0];
    wire x1 = x[1],     x0 = x[0];
    wire d2, d1, d0;

    assign d2 = ( q2 & ~x1)
              | (~q0 & ~x1 &  x0)
              | ( q1 & ~x1 &  x0)
              | ( q1 & ~q0 &  x0)
              | ( q2 &  q1 &  x0)
              | ( q2 & ~q0 &  x0)
              | ( q2 & ~q1 & ~x0)
              | (~q2 &  q0 &  x1 & ~x0);

    assign d1 = ( q1 & ~x1 & ~x0)
              | (~q2 &  q1 & ~q0 &  x1)
              | ( q2 &  q1 &  x1 &  x0)
              | ( q2 & ~q0 &  x1 &  x0)
              | (~q2 & ~q1 &  q0 & ~x1 & x0);

    assign d0 = ( x1 & ~x0)
              | ( q0 & ~x0)
              | (~q0 & ~x1 &  x0)
              | ( q2 & ~x1 &  x0)
              | ( q2 & ~q1 & ~q0 &  x0)
              | ( q2 &  q1 &  q0);

    // 3x D Flip-Flops with Active-Low Asynchronous Reset
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            state <= S0_IDLE;
        else
            state <= {d2, d1, d0};
    end

    // Pure Moore Outputs (Direct State Decoding — matches LAGUS3.bdf 100%)
    assign led_n   =  q2 & q1 & ~q0; // S6 (110)
    assign led_c   =  q2 & q1 &  q0; // S7 (111)
    assign led_any =  q2 & q1;       // S6 or S7

endmodule`;

const VERILOG_TB = `\`timescale 1ns/1ps
// ============================================================================
// Self-Checking Testbench for Morse Code Decoder (C & N, ID **92 -> mod 50 = 42)
// Verifies expected state and LED outputs after EVERY event with $fatal
// ============================================================================

module tb_morse_decoder_cn;
    reg        clk;
    reg        rst_n;
    reg  [1:0] x;
    wire [2:0] state;
    wire       led_n, led_c, led_any;

    localparam [1:0] WAIT = 2'b00, DOT = 2'b01, DASH = 2'b10, END = 2'b11;
    localparam [2:0] S0=3'd0, S1=3'd1, S2=3'd2, S3=3'd3, S4=3'd4, S5=3'd5, S6=3'd6, S7=3'd7;

    morse_decoder_cn dut (
        .clk(clk), .rst_n(rst_n), .x(x),
        .state(state), .led_n(led_n), .led_c(led_c), .led_any(led_any)
    );

    initial clk = 0;
    always #5 clk = ~clk;

    task step_check(input [1:0] sym, input [2:0] exp_st, input exp_n, input exp_c);
        begin
            x = sym;
            @(posedge clk);
            #1;
            if (state !== exp_st || led_n !== exp_n || led_c !== exp_c || led_any !== (exp_n | exp_c)) begin
                $display("FAIL @ %0t: sym=%b got state=%0d N=%b C=%b | exp state=%0d N=%b C=%b",
                         $time, sym, state, led_n, led_c, exp_st, exp_n, exp_c);
                $fatal(1, "Assertion failed");
            end
        end
    endtask

    task do_reset;
        begin
            rst_n = 0; x = WAIT; #3;
            if (state !== S0 || led_n !== 0 || led_c !== 0) $fatal(1, "Async reset failed");
            #7; rst_n = 1;
        end
    endtask

    initial begin
        $dumpfile("morse_decoder_cn.vcd");
        $dumpvars(0, tb_morse_decoder_cn);

        do_reset();

        // (a) N (— • + END) with wait at S2 (Strict End-of-Character)
        step_check(DASH, S1, 0, 0);
        step_check(DOT,  S2, 0, 0);
        step_check(WAIT, S2, 0, 0);
        step_check(END,  S6, 1, 0);

        // (c) Hold across multiple WAIT and repeated END cycles
        step_check(WAIT, S6, 1, 0);
        step_check(WAIT, S6, 1, 0);
        step_check(END,  S6, 1, 0);

        // (d) Pure Moore Auto-Clear N -> C at first Clock edge receiving DASH
        step_check(DASH, S1, 0, 0);
        step_check(DOT,  S2, 0, 0);
        step_check(DASH, S3, 0, 0);
        step_check(DOT,  S4, 0, 0);
        step_check(WAIT, S4, 0, 0);
        step_check(END,  S7, 0, 1);

        // Back-to-back C -> C, C -> N, N -> N
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0);
        step_check(DASH, S3, 0, 0); step_check(DOT, S4, 0, 0); step_check(END, S7, 0, 1);
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0);
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0);

        // Auto-Clear when new character starts with DOT -> TRAP
        step_check(DOT,  S5, 0, 0);
        step_check(DASH, S5, 0, 0);
        step_check(DOT,  S5, 0, 0);
        step_check(END,  S0, 0, 0);

        // (e) Rejection: T, K, D, Over-length
        step_check(DASH, S1, 0, 0); step_check(END, S0, 0, 0);
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0); step_check(END, S0, 0, 0);
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DOT,  S5, 0, 0); step_check(END, S0, 0, 0);
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0);
        step_check(DOT,  S4, 0, 0); step_check(DOT, S5, 0, 0); step_check(DASH, S5, 0, 0); step_check(END, S0, 0, 0);

        // Master Reset mid-character, TRAP, latched LED
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0); do_reset();
        step_check(DOT, S5, 0, 0); do_reset();
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0); do_reset();

        $display("ALL SELF-CHECKING VERIFICATION CASES PASSED!");
        $finish;
    end
endmodule`;

function copyCode(id) {
  const txt = document.getElementById(id).textContent;
  navigator.clipboard.writeText(txt).then(() => alert('คัดลอกโค้ดเรียบร้อยแล้ว!'));
}

// ============================================================================
// TAB 6: STATIC TIMING VERIFICATION (a-e) — PURE MOORE
// ============================================================================
function renderStaticTiming() {
  const cases = [
    { id: '(a)', title: 'Letter 1 Match & Latch — ตัวอักษร N (— • + END)', seq: [2, 1, 3, 0], note: 'ที่ S2 (— •) ไฟ LED_N ยังเป็น 0 จนกระทั่งได้รับ END (11) จึงเปลี่ยนไป S6 และค้าง LED_N = S6 = 1' },
    { id: '(b)', title: 'Letter 2 Match & Latch — ตัวอักษร C (— • — • + END)', seq: [2, 1, 2, 1, 3, 0], note: 'ตอนผ่าน S2 (— •) ไฟ LED_N ไม่กระพริบติด! และเมื่อจบครบ 4 สัญลักษณ์ + END จึงเข้า S7 ค้าง LED_C = S7 = 1' },
    { id: '(c)', title: 'Hold Duration Across Idle Cycles — ค้างไฟข้ามหลายรอบ Idle', seq: [2, 1, 3, 0, 0, 3, 0], note: 'หลังจาก LED_N ค้างที่ S6 ไม่ว่าจะได้รับ WAIT (00) หรือ END (11) ซ้ำกี่รอบ ไฟยังคงติดค้างตลอด' },
    { id: '(d)', title: 'Immediate Auto-Clear at First Rising Clock Edge — ดับไฟทันทีที่ขอบ Clock แรกที่รับสัญลักษณ์ใหม่', seq: [2, 1, 3, 0, 2, 1, 2, 1, 3], note: 'จาก S6 (LED_N=1) ทันทีที่ขอบขาขึ้น Clock แรกที่ FSM รับ DASH (10) สถานะจะย้ายจาก S6→S1 และ LED_N (=S6) ดับลงเป็น 0 พร้อมกันทันทีโดยไม่เสียสัญลักษณ์แรก จากนั้นถอดรหัส C ต่อจนติด LED_C ที่ S7' },
    { id: '(e)', title: 'Rejection of Invalid / Prefix-Only / Over-Length — ปฏิเสธลำดับผิด', seq: [2, 3, 1, 2, 3, 2, 1, 2, 1, 1, 3], note: 'ส่งเฉพาะ — (T), ขึ้นต้นด้วย • (A) และส่งเกิน 4 ตัว (— • — • •) ทั้งหมดถูกส่งไป TRAP (S5) หรือ S0 โดย LED ทั้งสองดับสนิท 0 ตลอดเวลา' }
  ];

  const wrap = document.getElementById('static-timing-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  cases.forEach((c, idx) => {
    let st = 0;
    const pts = [{ x: 0, state: 0, lbl: 'RST' }];
    c.seq.forEach(x => {
      st = NEXT_STATE[st][x];
      pts.push({ x, state: st, lbl: SYMBOLS[x].short });
    });

    const block = document.createElement('div');
    block.style.marginBottom = '18px';
    block.innerHTML = `
      <h3 style="margin:0 0 6px;">${c.id} ${c.title}</h3>
      <p style="margin:0 0 8px; font-size:0.86rem; color:var(--text-muted);">${c.note}</p>
      <div class="waveform-wrap"><canvas id="static-wf-${idx}" width="1040" height="175"></canvas></div>`;
    wrap.appendChild(block);

    const canvas = block.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const sigs = [
      { name: 'LED_N', color: '#10b981', get: p => STATES[p.state].ledN },
      { name: 'LED_C', color: '#0ea5e9', get: p => STATES[p.state].ledC }
    ];
    const left = 65, stepW = Math.min(82, Math.floor((canvas.width - left - 20) / pts.length));
    pts.forEach((p, i) => {
      const x = left + i * stepW;
      ctx.strokeStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, 165); ctx.stroke();
      ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillStyle = p.lbl === 'END' ? '#fbbf24' : '#38bdf8';
      ctx.fillText(p.lbl, x + 8, 28);
      ctx.fillStyle = p.state === 5 ? '#f87171' : (p.state >= 6 ? '#34d399' : '#facc15');
      ctx.fillText(STATES[p.state].name, x + 8, 60);
    });
    sigs.forEach((s, r) => {
      const yBase = 108 + r * 42, yHigh = yBase - 20;
      ctx.fillStyle = s.color; ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillText(s.name, 10, yBase - 6);
      ctx.strokeStyle = s.color; ctx.lineWidth = 2.2; ctx.beginPath();
      pts.forEach((p, i) => {
        const y = s.get(p) ? yHigh : yBase;
        const x1 = left + i * stepW, x2 = x1 + stepW;
        if (i === 0) ctx.moveTo(x1, y); else ctx.lineTo(x1, y);
        ctx.lineTo(x2, y);
      });
      ctx.stroke();
    });
  });
}

// ============================================================================
// TAB 7: COMPREHENSIVE 32-QUESTION CATEGORIZED INTERVIEW BANK
// ============================================================================
const QA_CATS = [
  { id: 'all',   label: '📋 ทั้งหมด (32 ข้อ)' },
  { id: 'arch',  label: '1. โจทย์ & สถาปัตยกรรม' },
  { id: 'fsm',   label: '2. State / Table / K-Map' },
  { id: 'bdf',   label: '3. ผัง Quartus (สาย & FF)' },
  { id: 'moore', label: '4. Pure Moore & จุดวัดดับไฟ' },
  { id: 'sim',   label: '5. Simulation & Timing' },
  { id: 'hw',    label: '6. Breadboard & แก้ปัญหา' }
];

const QA_ITEMS = [
  // --- Category 1: arch ---
  {
    cat: 'arch',
    q: '1. โปรเจกต์นี้ทำอะไร และทำไมคุณถึงได้ตัวอักษร N กับ C?',
    short: 'สร้างวงจรดิจิทัลเชิงลำดับแบบซิงโครนัส (Synchronous Sequential Circuit) ถอดรหัสมอร์สแบบอนุกรมแล้วติดไฟ LED ค้างไว้ รหัสลงท้าย 92 → 92 mod 50 = 42 ซึ่งตรงกับคู่ N (— •) และ C (— • — •) ครับ',
    deep: 'ใบงานกำหนดให้ทุกคู่ตัวอักษรในตาราง 00–49 มี Shared Prefix ร่วมกันเพื่อให้นักศึกษาทุกคนมีความซับซ้อนของ FSM เท่ากัน สำหรับคู่ 42 ตัว N (— •) เป็น 2 ตัวแรกของตัว C (— • — •) พอดี จึงต้องแยกแสดงผลเป็น LED_N (S6) และ LED_C (S7) และบังคับตรวจจับ END Delimiter ก่อนเปิดไฟเสมอ',
    keys: '92 mod 50 = 42, Shared Prefix, Latching LED'
  },
  {
    cat: 'arch',
    q: '2. ทำไมถึงต้องแยกวงจรออกเป็น 2 Stage (Stage 1 + Stage 2) ไม่ทำรวมใน FSM เดียว?',
    short: 'เพราะถ้าเอาการนับเวลา Dot (~500ms), Dash (~1000ms) และ END (>2000ms) ไปรวมใน Core FSM เดียวกัน จะต้องเพิ่มสถานะนับเวลาอีกหลายสิบสถานะ ทำให้จำนวน Flip-Flop และขนาด K-Map ใหญ่เกินความจำเป็นครับ',
    deep: 'การแยก Modular 2-Stage ทำให้ Stage 1 (7474 + 74161×2) รับหน้าที่วัดความกว้างปุ่มและช่วงว่างแล้วบีบออกมาเป็นรหัส 2 บิต X1X0 (00=WAIT, 01=DOT, 10=DASH, 11=END) ส่วน Stage 2 (Core Moore FSM) รับแค่รหัส 2 บิต จึงใช้เพียง 8 สถานะ (D-FF 3 ตัวพอดี 2³=8) ออกแบบ ทดสอบ และไล่แก้แยกทีละส่วนได้ง่ายมาก',
    keys: 'Modular 2-Stage, 2-bit X1X0, 8 States / 3 D-FF'
  },
  {
    cat: 'arch',
    q: '3. ทำไมถึงออกแบบเป็น Pure Moore Machine แทนที่จะเป็น Mealy Machine?',
    short: 'เพราะโจทย์ต้องการให้หลอดไฟ LED ติดค้างตามผลที่ถอดรหัสได้ (Latching) ซึ่งใน Pure Moore Machine เอาต์พุตขึ้นกับ Present State อย่างเดียว (LED_N = S6, LED_C = S7) จึงนิ่งและไม่กระพริบตามอินพุต X1X0 ระหว่างรอบ Clock ครับ',
    deep: 'ถ้าเป็น Mealy Machine เอาต์พุตขึ้นกับทั้ง Present State และ Input ทำให้จังหวะที่อินพุต X1X0 เปลี่ยนก่อนขอบ Clock อาจเกิด Glitch หรือไฟเปลี่ยนก่อนเข้าสถานะจริง และถ้าต้องการให้ไฟติดค้างยาวๆ ยังไงก็ต้องมีสถานะค้าง S6/S7 อยู่ดี Pure Moore จึงตรงโจทย์ สะอาด และต่อตรงจากขา S6/S7 ของ 74138+NOT ได้เลย',
    keys: 'Pure Moore, Output = f(Present State), Glitch-free across inputs'
  },
  {
    cat: 'arch',
    q: '4. เกณฑ์เวลา Dot/Dash/END ในใบงานแปลงเป็นความถี่ Clock บนวงจรจริงอย่างไร?',
    short: 'บนบอร์ด STM32 สร้าง Clock 4 Hz หนึ่งคาบยาว 250 ms ถ้าขอบขาขึ้นอ่านปุ่มที่กดได้ 1–3 ขอบจะส่ง DOT เมื่อปล่อย ส่วนตั้งแต่ขอบที่ 4 เป็นต้นไปจะส่ง DASH ตัวนับพักสร้าง END เมื่ออ่านการปล่อยได้ 8 ขอบครับ',
    deep: 'เวลาจากเริ่มกดถึงขอบที่ 4 อยู่ราว 0.75–1.00 s ตามเฟสของปุ่ม เวลาจากปล่อยถึงขอบว่างที่ 8 อยู่ราว 1.75–2.00 s ถ้าปุ่มยังว่าง FSM จะรับ END ที่ขอบถัดไป การแตะสั้นที่อยู่ระหว่างขอบอาจไม่เกิดสัญลักษณ์ ใน ModelSim เราใช้ Clock 10 MHz (100 ns/คาบ) เพื่อจำลองจำนวนขอบชุดเดียวกัน',
    keys: '4 Hz (250 ms/CLK), QC=4 CLK, QD=8 CLK, 10 MHz sim scale'
  },
  {
    cat: 'arch',
    q: '5. ในวงจรนี้มี Unused State Codes หรือไม่ และทำไมยังต้องมีปุ่ม Master Reset?',
    short: 'ไม่มี Unused State Codes ครับ เพราะใช้ D-FF 3 ตัว มีรหัสทั้งหมด 2³ = 8 รหัส และใช้งานครบทุกตัวตั้งแต่ S0 (000) ถึง S7 (111) แต่ยังต้องมี Master Reset (RST_N) เพราะตอนเปิดไฟเลี้ยงครั้งแรก Flip-Flop อาจสุ่มค้างที่สถานะใดก็ได้ครับ',
    deep: 'การใช้ครบ 8/8 สถานะช่วยตัดปัญหาวงจรค้างอยู่ในสถานะที่ไม่ได้ออกแบบไว้ แต่ไม่ได้การันตีว่าเปิดเครื่องแล้ว Q2Q1Q0 จะเป็น 000 เสมอ (อาจสุ่มติด S6 หรือ S7 ทำให้ LED ติดเองตอนเปิดเครื่อง) จึงต้องมี Master Reset แบบ Active-LOW ต่อเข้าขา CLRN ของ 74175 เพื่อบังคับกลับ S0 และดับไฟทันที',
    keys: 'Zero Unused States (8/8), Power-on state uncertainty, Async CLRN'
  },

  // --- Category 2: fsm ---
  {
    cat: 'fsm',
    q: '6. ในเมื่อ N (— •) เป็นส่วนต้น (Prefix) ของ C (— • — •) วงจรป้องกันไม่ให้ LED_N ติดก่อนเวลาได้อย่างไร?',
    short: 'เราใช้กฎ Strict End-of-Character Verification โดยกำหนดให้ที่สถานะ S2 (รับ — • แล้ว) เอาต์พุต LED_N = 0 เสมอ ไฟจะติดก็ต่อเมื่อได้รับ END (11) เพื่อย้ายไป S6 เท่านั้นครับ',
    deep: 'ถ้าผู้ส่งกำลังส่งตัว C (— • — •) เมื่อถึง S2 สัญลักษณ์ถัดไปจะเป็น DASH (10) ไม่ใช่ END (11) วงจรจึงเดินต่อไป S3 → S4 แล้วค่อยรอ END เข้า S7 (LED_C = 1) ตลอดเส้นทางนี้วงจรไม่เคยเข้า S6 เลย ทำให้ LED_N ดับสนิท 100% ไม่กระพริบหลอก',
    keys: 'Strict End-of-Character, S2 output = 00, Branching at S2'
  },
  {
    cat: 'fsm',
    q: '7. ทำไมที่ S4 (รับ — • — • ครบ 4 ตัวของ C แล้ว) ยังไม่เปิดไฟ LED_C ทันที?',
    short: 'เพราะยังไม่รู้ว่าผู้ส่งจบตัวอักษรแล้วหรือยังครับ ถ้าผู้ส่งกดต่อเป็น 5 สัญลักษณ์ (เช่น — • — • •) ซึ่งเป็นรหัสยาวเกิน วงจรต้องส่งไป S5 (TRAP) โดยที่ LED_C ห้ามกระพริบติดก่อนเด็ดขาดครับ',
    deep: 'เช่นเดียวกับ S2 สถานะ S4 เป็นเพียง "Candidate for C" เท่านั้น เมื่อรับ WAIT (00) จะค้าง S4 (LED=00), รับ END (11) ถึงจะยืนยันเข้า S7 (LED_C=1) และถ้ารับ DOT (01) หรือ DASH (10) เกินมา จะถูกผลักเข้ากับดัก S5 ทันที',
    keys: 'Candidate State S4, Over-length rejection, Wait for END (11)'
  },
  {
    cat: 'fsm',
    q: '8. สถานะ S5 (TRAP / Error) มีไว้ทำไม? ถ้าตัด S5 ออกแล้วให้ผิดปุ๊บกลับ S0 เลยจะเกิดปัญหาอะไร?',
    short: 'ถ้าตัด S5 ออกแล้วเผลอรีเซ็ตกลับ S0 ทันที เศษสัญลักษณ์ท้ายตัวอักษรที่ผิดอาจไปบังเอิญตรงกับ N หรือ C ทำให้ไฟติดมั่วได้ครับ S5 จึงมีไว้ขังความผิดพลาดจนกว่าจะจบตัวอักษรด้วย END (11)',
    deep: 'ตัวอย่างชัดเจนมาก: สมมติผู้ส่งตั้งใจส่งตัว R (• — •) ซึ่งไม่ใช่เป้าหมาย ถ้าไม่มี S5 พอรับ • แรกแล้วกลับ S0 สองตัวหลังที่เหลือคือ — • จะถูกถอดรหัสผิดเป็นตัว N ทันที! การมี S5 (วน 00, 01, 10 ค้างที่ S5 และออกได้เฉพาะ 11→S0) จึงรับประกันความถูกต้อง 100%',
    keys: 'False Positive Prevention, ตัวอย่าง R (• — •) vs N (— •), Exit only on END'
  },
  {
    cat: 'fsm',
    q: '9. ขณะค้างไฟอยู่ที่ S6 หรือ S7 แล้วเริ่มส่งตัวอักษรใหม่ ทำไมไม่กลับไป S0 ก่อนแล้วค่อยไป S1?',
    short: 'เพราะถ้ากลับไป S0 ก่อน เราจะเสียสัญลักษณ์แรกของตัวอักษรใหม่ไปทันทีครับ! กฎ Auto-Clear บังคับให้ดับไฟและประเมินสัญลักษณ์แรกของตัวใหม่เลย S6/S7 จึงกระโดดตรงไป S1 เมื่อได้ DASH (10) หรือไป S5 เมื่อได้ DOT (01) ครับ',
    deep: 'สมมติไฟ N ติดค้างที่ S6 แล้วผู้ส่งเริ่มเคาะตัว C (— • — •) ทันทีที่ปล่อยขีดแรก (10) ขอบขาขึ้น Clock จะย้ายจาก S6→S1 (ดับ LED_N พร้อมบันทึกขีดแรกแล้ว!) ทำให้เคาะต่ออีกแค่ • — • + END ก็ได้ตัว C ครบ 4 ตัวพอดีโดยไม่ต้องเคาะขีดแรกซ้ำ',
    keys: 'Zero symbol loss, S6/S7 + 10 → S1, S6/S7 + 01 → S5'
  },
  {
    cat: 'fsm',
    q: '10. อธิบายขั้นตอนการแปลงจาก State Diagram ไปเป็น State Table และสมการ Excitation ของ D Flip-Flop?',
    short: 'นำ 8 สถานะ (Q2Q1Q0 = 000..111) จับคู่กับ 4 อินพุต (X1X0 = 00..11) ได้ตาราง 32 แถว ไล่หา Next State (Q2+Q1+Q0+) ตามลูกศร และเพราะ D Flip-Flop มีคุณสมบัติ Q(t+1) = D ค่า Next State จึงเป็นค่าอินพุต D2, D1, D0 ได้เลยครับ',
    deep: 'นี่คือเหตุผลที่นิยมใช้ D Flip-Flop (74175) ในการออกแบบ FSM มากกว่า JK Flip-Flop เพราะไม่ต้องแปลง Excitation Table เพิ่มเติม ลดโอกาสผิดพลาดตอนทำ K-Map หรือการเขียนสมการตรงจาก Decoder 74138',
    keys: '32 Rows (8×4), Binary State Assignment, D_i = Q_i(t+1)'
  },
  {
    cat: 'fsm',
    q: '11. 5-Variable Karnaugh Map (Q2, Q1, Q0, X1, X0) อ่านและจับกลุ่มข้ามชั้นอย่างไร?',
    short: 'แบ่งตาราง 32 ช่องออกเป็น 2 แผ่น 4×4 ซ้อนกัน คือชั้น Q2=0 (S0–S3) และชั้น Q2=1 (S4–S7) เรียงแถวและคอลัมน์แบบ Gray Code (00,01,11,10) แล้ววงกลุ่มขนาด 2^k ได้ทั้งภายในแผ่นเดียวกันและซ้อนตรงตำแหน่งเดียวกันข้าม 2 ชั้นครับ',
    deep: 'ตัวอย่างเช่นในสมการ D0 คอลัมน์ X1X0=10 เป็นเลข 1 ครบทั้ง 4 แถวในชั้น Q2=0 และครบทั้ง 4 แถวในชั้น Q2=1 รวมเป็นกลุ่ม 8 ช่องข้ามชั้น ทำให้ Q2, Q1, Q0 หายหมด เหลือเทอมสั้นมากคือ X1·X0\' เพียงเทอมเดียว (ตรงกับ D0_10N = LOGIC_HIGH·IN_10 ในผัง Quartus เป๊ะ!)',
    keys: '2 Layers (Q2=0/1), Gray Code, Overlay Grouping, 8-cell group X1·X0\''
  },
  {
    cat: 'fsm',
    q: '12. ทำไมในผัง Quartus ถึงใช้โครงสร้าง 74138 + OR–AND–OR แทนที่จะต่อตามสมการ K-Map SOP ตรงๆ?',
    short: 'เพราะโครงสร้าง 74138 + OR–AND–OR ตรงกับสมการในหน้า 5–6 ของเอกสาร (แยกตาม 4 กรณี IN_00..IN_11) ไล่ตรวจสอบกับ State Table 32 แถวได้ทันทีทีละช่อง และต่อ LED_N = S6 / LED_C = S7 จากขา Decoder ได้เลยโดยไม่ต้องเพิ่มเกต AND3 ครับ',
    deep: 'หากต่อแบบ K-Map SOP ตรงๆ ต้องใช้เกต AND หลายขนาดตั้งแต่ 2, 3, 4 ถึง 5 อินพุต (74LS08/11/21 + พ่วงเกต 5 ขา) และต้องมี OR5/OR6/OR8 ซึ่งหา IC ตรงเบอร์ยากและไล่สายตรวจสอบลำบาก ส่วนแบบ 74138 ใช้แค่ AND2, OR2, OR4 มาตรฐานซ้ำๆ เป็นระเบียบและแชร์สาย S0–S7 ร่วมกันทุกบล็อก',
    keys: '74138 Decoder, Direct 32-row traceability, Standard 2/4-input gates'
  },
  {
    cat: 'fsm',
    q: '13. ในผัง Quartus มีทริกลดเกตจุดไหนที่ฉลาดเป็นพิเศษในบล็อก D0 และ D2?',
    short: 'มี 2 จุดเด่นครับ: (1) ใน D0 กรณี DASH (10) ทุกสถานะ S0–S7 ได้ D0=1 หมด จึงใช้ D0_10N = LOGIC_HIGH · IN_10 ไม่ต้อง OR ทั้ง 8 สถานะ และ (2) ใน D2 กรณี DOT (01) มีแค่ S1 ตัวเดียวที่เป็น 0 จึงดึงขา Y1N (S1_NOT) จาก 74138 มา AND กับ IN_01 เกตเดียวจบครับ',
    deep: 'ถ้าเขียนตรงๆ โดยไม่สังเกตทริกนี้ พจน์ DASH ของ D0 ต้องใช้ OR รวม 8 สถานะ (S0+..+S7) และพจน์ DOT ของ D2 ต้องใช้ OR รวม 7 สถานะ (S0+S2+..+S7) การใช้ LOGIC_HIGH และ S1_NOT (Y1N Active-LOW = 1 ทุกสถานะยกเว้น S1) ช่วยตัดเกต OR4/OR2 ออกไปได้ถึงเกือบ 10 ตัว!',
    keys: 'D0_10N = VCC·IN_10, D2_01N = S1_NOT·IN_01, Y1N Active-LOW trick'
  },

  // --- Category 3: bdf ---
  {
    cat: 'bdf',
    q: '14. อธิบายหน้าที่ของ Flip-Flop และ Counter ทั้ง 4 ตัวใน LAGUS3.bdf (RX_FF, PRESS_COUNT, PAUSE_COUNT, STATE_FF)?',
    short: '(1) RX_FF (7474) จำค่าปุ่มกดย้อนหลัง 1 รอบ Clock สร้าง PULSE ตอนปล่อยปุ่ม, (2) PRESS_COUNT (74161) นับเวลากดครบ 4 รอบแยก DOT/DASH, (3) PAUSE_COUNT (74161) นับเวลาว่างครบ 8 รอบสร้าง END, (4) STATE_FF (74175) เก็บสถานะ 3 บิต Q2Q1Q0 ของ Moore FSM ครับ',
    deep: 'ทั้ง 4 ตัวใช้ Clock (CLK) ตัวเดียวกันทั้งหมดทำให้ทั้งระบบเป็น Synchronous: Stage 1 แปลงสัญญาณปุ่มกด Morse_In เป็นรหัส 2 บิต X1X0 ให้พร้อมก่อนขอบขาขึ้น Clock แล้ว STATE_FF จะอัปเดตสถานะ Q2Q1Q0 ในขอบขาขึ้นนั้นพร้อมกัน',
    keys: '7474 (1-CLK delay), 74161×2 (QC=4 / QD=8), 74175 (State Reg)'
  },
  {
    cat: 'bdf',
    q: '15. ทำไมขา CLRN ของ PRESS_COUNT (74161) ต้องต่อผ่าน PRESS_CLEAR (Morse_In + MORSE_PREV) แทนต่อตรงกับ Morse_In?',
    short: 'เพราะตอนปล่อยปุ่ม Morse_In จะตกเป็น 0 ทันที ถ้าต่อ CLRN = Morse_In ตรงๆ ตัวนับจะถูกล้างเป็น 0 ก่อนที่จังหวะ PULSE จะทันอ่านค่า DASH (QC) ครับ การ OR กับ MORSE_PREV จึงช่วยค้างค่าตัวนับไว้จนถึงขอบขาขึ้น Clock ถัดไปครับ',
    deep: 'ไล่ตามเวลาจริง: ขณะกด DASH ยาว 400 ns ค่า QC=1 และ MORSE_PREV=1 พอปล่อยปุ่มที่ 3,100 ns ค่า Morse_In=0 แต่ MORSE_PREV ยังเป็น 1 ทำให้ PRESS_CLR_N = 0+1 = 1 ตัวนับไม่ถูกล้าง! ช่วง 3,100–3,150 ns จึงเกิด PULSE=1 และ DASH_VALID=1 ส่ง X1X0=10 เข้า FSM พอถึงขอบ Clock 3,150 ns ค่า MORSE_PREV ถึงจะลงเป็น 0 → PRESS_CLR_N=0 → ล้าง PRESS_COUNT กลับ 0 พร้อมรับตัวถัดไปอย่างสมบูรณ์แบบ',
    keys: 'PRESS_CLR_N = Morse_In + MORSE_PREV, Hold QC during PULSE, Clear after CLK edge'
  },
  {
    cat: 'bdf',
    q: '16. ทำไมตัวนับ 74161 ทั้งสองตัว (PRESS_COUNT และ PAUSE_COUNT) ถึงไม่นับล้นวนกลับไป 0 เมื่อกดค้างหรือปล่อยว่างนานๆ?',
    short: 'เพราะเราป้อนเอาต์พุตกลับขั้ว (NOT_QC จาก DASH_NOT และ NOT_QD จาก PAUSE_NOT) กลับเข้าขา ENP และ ENT ของตัวมันเองครับ พอ PRESS_COUNT นับถึง 4 (QC=1 → NOT_QC=0) หรือ PAUSE_COUNT ถึง 8 (QD=1 → NOT_QD=0) มันจะล็อกตัวเองหยุดนับค้างค่าไว้ทันทีครับ',
    deep: 'ใน Datasheet ของ 74LS161 ตัวนับจะนับต่อก็ต่อเมื่อ ENP=1 และ ENT=1 พร้อมกัน ถ้าไม่ทำ Self-Locking Feedback นี้ พอกด DASH ค้างครบ 8 รอบ QC จะวนกลับเป็น 0 ทำให้วงจรเข้าใจผิดว่าเป็น DOT แทน DASH! หรือถ้าปล่อยว่างครบ 16 รอบ QD จะตกเป็น 0 ทำให้สัญญาณ END ขาดช่วง',
    keys: 'Self-Locking Counter, NOT_QC → ENP/ENT (stop at 4), NOT_QD → ENP/ENT (stop at 8)'
  },
  {
    cat: 'bdf',
    q: '17. สัญญาณ PULSE สร้างขึ้นอย่างไร และทำไมต้องมี PULSE แทนที่จะส่งค่า DASH/DOT เข้า FSM ตลอดเวลากด?',
    short: 'PULSE = MORSE_PREV · NOT_MORSE (สร้างจาก RX_FF.1Q AND กับ MORSE_NOT) จะเป็น 1 เมื่อขอบก่อนหน้าอ่านปุ่มที่กดไว้ แล้วผู้ใช้ปล่อยปุ่ม พัลส์ยาวจากจังหวะปล่อยจนถึงขอบขาขึ้นถัดไป เพื่อให้ Core FSM อ่านสัญลักษณ์ DOT/DASH เพียงขอบ Clock เดียวไม่นับเบิ้ลหลายรอบครับ',
    deep: 'ถ้าไม่มี Edge Detector สร้าง PULSE แล้วส่งสัญญาณ DOT/DASH เข้า FSM ตรงๆ ระหว่างที่เรากดปุ่มค้างไว้ 4 รอบ Clock ตัว FSM จะเข้าใจว่าเราส่งสัญลักษณ์ซ้ำกันถึง 4 ตัวติดกันทันที! นอกจากนี้ PULSE ยังไม่ขึ้นระหว่างกด ทำให้ระบบตัดสินใจได้แม่นยำว่ากดสั้น (DOT) หรือกดยาว (DASH) หลังปล่อยปุ่มแล้วเท่านั้น',
    keys: 'Falling-edge release detector, Release to next rising edge (phase dependent), Prevent double counting'
  },
  {
    cat: 'bdf',
    q: '18. สัญญาณ PULSE กับ PAUSE ชื่อคล้ายกันมาก แตกต่างกันอย่างไรในวงจร?',
    short: 'PULSE คือพัลส์สั้นๆ ตอน "ปล่อยปุ่ม" (MORSE_PREV·NOT_MORSE) ใช้ส่ง DOT (01) หรือ DASH (10) เข้า FSM ส่วน PAUSE คือธงจากตัวนับช่วงว่าง PAUSE_COUNT (QD=1 เมื่อว่างครบ ≥8 รอบ Clock) ใช้ส่งรหัส END (11) เข้าทั้ง CODE_X1 และ CODE_X0 ครับ',
    deep: 'ดูในผังกล่องขวาจะเห็นชัด: PULSE คุมเกต DASH_PULSE (เข้า X1) และ DOT_PULSE (เข้า X0) โดยค้างตั้งแต่จังหวะปล่อยปุ่มจนถึงขอบขาขึ้น Clock ถัดไปแล้วลงเป็น 0 ส่วน PAUSE ต่อเข้าทั้ง CODE_X1 และ CODE_X0 พร้อมกันเพื่อบังคับ X1X0 = 11 และค้างเป็น 11 ไปเรื่อยๆ จนกว่าจะมีการกดปุ่มครั้งใหม่มาล้าง PAUSE_COUNT',
    keys: 'PULSE = Release DOT/DASH, PAUSE = Idle ≥8 CLK → END (11)'
  },
  {
    cat: 'bdf',
    q: '19. ในผัง LAGUS3 ล่าสุด ทำไมขาฝั่งที่ 2 ของ RX_FF (2PRN, 2D, 2CLRN, 2CLK) ถึงต่อเข้า LOGIC_HIGH (VCC) ทั้งหมด?',
    short: 'เพราะหลังเปลี่ยนเป็น Pure Moore เราใช้ RX_FF (7474) เพียงฝั่งที่ 1 (สร้าง MORSE_PREV) ส่วนฝั่งที่ 2 ไม่ได้ใช้งานแล้ว ตามหลักการออกแบบวงจรดิจิทัล ขาอินพุตของ FF ที่ไม่ได้ใช้ต้องผูกกับ VCC หรือ GND เสมอ ห้ามปล่อยลอย (Floating) เพื่อกัน Noise และกินไฟผิดปกติครับ',
    deep: 'เช่นเดียวกับขา 4D ของ STATE_FF (74175) ที่ผูกเข้า STATE_GND และขาโหลด A,B,C,D ของ 74161 ที่ผูกเข้า TIMING_GND ส่วนขาเอาต์พุตที่ไม่ได้ใช้ (1QN, 2Q, 2QN ของ 7474; QA, QB, RCO ของ 74161; 1QN–4QN, 4Q ของ 74175 รวม 16 ขา) สามารถเว้นว่างไว้ได้อย่างปลอดภัย',
    keys: 'No Floating Inputs, Unused FF half tied to VCC, Unused outputs left open'
  },
  {
    cat: 'bdf',
    q: '20. บนชิป 74LS138 (STATE_DECODER) ทำไมต้องต่อ G1 = VCC, G2AN = G2BN = GND และต้องมีเกต NOT อีก 8 ตัว (S0_N–S7_N)?',
    short: 'ตาม Datasheet ของ 74LS138 ชิปจะเปิดทำงานก็ต่อเมื่อ G1=1 และ G2A\'=G2B\'=0 พร้อมกัน และเพราะเอาต์พุต Y0N–Y7N ของ 74138 เป็นแบบ Active-LOW (สถานะที่ตรงจะเป็น 0) เราจึงต่อ NOT 8 ตัวเพื่อกลับเป็น Active-HIGH (S0–S7) ให้เข้าเกต OR–AND–OR ส่วน LED บนบอร์ดรับ Y6N/Y7N แบบดึงกระแสครับ',
    deep: 'นอกจากนี้เรายังแอบดึงสัญญาณก่อนผ่าน NOT ที่ขา Y1N มาใช้เป็นสาย S1_NOT (= 1 ในทุกสถานะยกเว้น S1) ป้อนเข้า D2_01N ได้ฟรีๆ โดยไม่ต้องเพิ่มเกตกลับขั้วเพิ่มด้วยครับ',
    keys: '74LS138 Enable (G1=1, G2A/B=0), Active-LOW Y0N–Y7N, NOT×8 → S0–S7'
  },
  {
    cat: 'bdf',
    q: '21. รหัสอินพุต 2 บิต X1, X0 ถูกถอดรหัสเป็น IN_00, IN_01, IN_10, IN_11 อย่างไร?',
    short: 'ใช้ NOT 2 ตัว (X1_NOT, X0_NOT) สร้าง NOT_X1, NOT_X0 แล้วใช้ AND2 จำนวน 4 ตัว (IN_00_GATE ถึง IN_11_GATE) สร้างสาย One-Hot 4 เส้นที่ทีละช่วงเวลาจะมีเพียงเส้นเดียวที่เป็น 1 ตามอินพุต WAIT/DOT/DASH/END ครับ',
    deep: 'IN_00 = NOT_X1·NOT_X0 (WAIT), IN_01 = NOT_X1·X0 (DOT), IN_10 = X1·NOT_X0 (DASH), IN_11 = X1·X0 (END) การแยกเป็น 4 สายแบบนี้ทำให้บล็อก D0, D1, D2 แค่เอาชุดสถานะของแต่ละกรณีมา AND กับ IN_xx แล้ว OR4 รวมกัน จบครบทุก 32 กรณีอย่างเป็นระบบ',
    keys: '2-to-4 Input Decoder, One-Hot IN_00..IN_11, OR–AND–OR structure'
  },

  // --- Category 4: moore ---
  {
    cat: 'moore',
    q: '22. คำว่า "immediately turn OFF" ในใบงานหน้า 1 วงจรของคุณนิยามจุดเริ่มวัดไว้ตรงไหน?',
    short: 'ในวงจร Synchronous Pure Moore FSM ของเรา นิยามจุด "รับสัญลักษณ์แรกของตัวใหม่" ไว้ที่ "ขอบขาขึ้นแรกของ Clock ที่ FSM รับค่า DOT/DASH" ครับ เมื่อถึงขอบ Clock นั้น FSM จะย้ายออกจาก S6/S7 ไป S1 หรือ S5 และ LED จะดับลงในจังหวะเดียวกันทันทีครับ',
    deep: 'ในผลซิม ModelSim (คาบ Clock 100 ns): เมื่อปล่อยปุ่มรับ DASH ที่ 3,100 ns (PULSE=1, X=10) ขอบขาขึ้น Clock แรกที่รับสัญลักษณ์คือ 3,150 ns ซึ่ง Q2Q1Q0 ย้ายจาก S7 (111) → S1 (001) และ LED_C (=S7) ดับลงที่ 3,150 ns พอดี บนบอร์ด 4 Hz ระยะจากปล่อยปุ่มที่วงจรเคยอ่านว่ากด ไปถึงขอบรับสัญลักษณ์อยู่ภายในประมาณ 250 ms ตามเฟสของการปล่อยครับ',
    keys: 'Synchronous Clock-Edge Definition, 3,150 ns / 5,050 ns, Pure Moore FSM'
  },
  {
    cat: 'moore',
    q: '23. ทำไมถึงเลือกต่อ S6 → LED_N และ S7 → LED_C โดยตรง แทนที่จะเพิ่มวงจร Async Preset มาดับไฟตั้งแต่ตอน PULSE ขึ้น?',
    short: 'เพราะการต่อตรงทำให้ได้ Pure Moore FSM แท้ 100%, ลดเกตลงได้ 4 ตัว + ไม่ต้องใช้ FF ฝั่งที่ 2 (ไม่ต้องใช้ชิป 74LS11 และลด 74LS08/04), ตัดเส้นทาง Async Preset ที่เสี่ยง Timing/Recovery และให้เอาต์พุต LED ตามสถานะเหมือนใน Verilog ของ Core FSM ครับ',
    deep: 'ถ้าเพิ่มวงจร Asynchronous Blanking (ใช้ขา 2PRN ของ 7474 + AND3 + AND2×2 + NOT) จะดับไฟเร็วขึ้นเพียงไม่เกินประมาณ 1 คาบ Clock (ขึ้นกับเฟสการปล่อยปุ่ม: ในซิมตัวอย่างที่คาบ 100 ns ห่างจาก PULSE ถึงขอบขาขึ้น 50 ns และที่ 4 Hz หนึ่งคาบ = 250 ms) แต่แลกมาด้วยความซับซ้อนที่สูงขึ้น เอาต์พุตไม่เป็น Pure Moore และเพิ่มเส้นทาง Recovery จาก Async Preset การต่อตรงจึงสะอาด เสถียร และต่อบนเบรดบอร์ดได้ง่ายกว่ามาก',
    keys: 'Save 4 gates + 1 FF + 74LS11, No Async Preset path, Verilog parity'
  },
  {
    cat: 'moore',
    q: '24. สมการเอาต์พุตของ LED_N และ LED_C เขียนได้อย่างไรทั้งในรูป Q2,Q1,Q0 และในรูป S6,S7?',
    short: 'LED_N = S6 = Q2 · Q1 · Q0\' และ LED_C = S7 = Q2 · Q1 · Q0 ครับ (และถ้าต้องการรวมเป็น LED หลอดเดียวตามตัวเลือก ใช้ LED_ANY = S6 + S7 = Q2 · Q1 ได้เลยครับ)',
    deep: 'สังเกตข้อดีของการกำหนด State Assignment ให้ S6 = 110 และ S7 = 111: ทั้งสองสถานะมี Q2=1 และ Q1=1 ร่วมกัน (ต่างกันแค่ Q0) ดังนั้นหากต้องการรวมเป็นหลอดเดียวแค่ใช้ AND2 (Q2·Q1) ตัวเดียวจบ และหากแยก 2 หลอดก็ดึงตรงจาก S6 และ S7 ของ 74138+NOT ได้ทันที',
    keys: 'LED_N = Q2·Q1·Q0\', LED_C = Q2·Q1·Q0, LED_ANY = Q2·Q1'
  },

  // --- Category 5: sim ---
  {
    cat: 'sim',
    q: '25. ผลซิม ModelSim (21,200 ns) ยืนยันเงื่อนไข (a)–(e) ในใบงานครบอย่างไรบ้าง?',
    short: 'ดูผลจาก LAGUS3.msim.vcd ที่จำลองด้วยอินพุต Waveform.vwf ครับ (b) ส่ง C ได้ END ที่ 2,450 ns ไฟ C ติด 2,550 ns โดย N ไม่ติดก่อน, (d) ปล่อย DASH 3,100→ไฟ C ดับ 3,150 ns เข้า S1, (a/c) ส่ง N ได้ END ที่ 4,150 ns ไฟ N ติดค้าง 4,250 ns, (d) ปล่อย DOT 5,000→ไฟ N ดับ 5,050 ns เข้า S5, (e) ทดสอบ E, D, K, T, ยาวเกิน ดับสนิททุกตัว + Master Reset 15,000/17,700 ns และแตะสั้น 20,170–20,190 ns ไฟ N ยังติดค้างครับ',
    deep: 'ใน 6.1 อ่าน Q2Q1Q0 และ LED ทั้งสองจาก VCD ของชุดที่ป้อนจริง ส่วน 6.2 เดินตารางสถานะตามสัญลักษณ์ทีละตัว หากต้องการทวนทั้ง 32 คู่ของสถานะและอินพุต ให้เปิดตาราง 8 × 4 ในแท็บ 3',
    keys: '21,200 ns, 11 Signals, 0 Errors/Warnings, All (a)-(e) + Reset + Short Tap'
  },
  {
    cat: 'sim',
    q: '26. ถ้ามีคนเผลอแตะปุ่มสั้นมากๆ ระหว่างขอบ Clock (20,170–20,190 ns) ขณะไฟ N ค้างอยู่ จะเกิดอะไรขึ้น?',
    short: 'ในช่วง 20,170–20,190 ns ปุ่มถูกกดและปล่อยจบลงระหว่างขอบขาขึ้น Clock 20,150 ns กับ 20,250 ns ทำให้ RX_FF จับไม่ทัน ไม่เกิด MORSE_PREV และไม่เกิด PULSE ดังนั้น FSM คงอยู่ที่ S6 และ LED_N ยังคงติดค้างไม่ดับพลาดครับ',
    deep: 'หมายเหตุตามตรงเพื่อตอบอาจารย์อย่างโปร่งใส: วงจรไม่ได้เพิ่มตัวกรองความกว้างขั้นต่ำของ DOT แยกต่างหาก ดังนั้นการแตะสั้นที่รอดคือการแตะที่หล่นระหว่างขอบขาขึ้น Clock เท่านั้น หากกดคร่อมขอบขาขึ้น Clock อย่างน้อย 1 ขอบ (<4 รอบ) วงจรจะนับเป็น DOT (01) ตามดีไซน์ครับ',
    keys: 'Between rising edges (20,150 / 20,250 ns), No PULSE, LED_N stays ON'
  },
  {
    cat: 'sim',
    q: '27. ใน Quartus Compilation ทำไม Analysis & Synthesis กับ Fitter ผ่าน (10 ALM, 12 Registers) แต่ Timing Analyzer ยังมี Critical Warning (332148)?',
    short: 'เพราะยังไม่ได้สร้างไฟล์กำหนดเงื่อนไขความถี่นาฬิกา (.sdc) ครับ Quartus จึงตั้งค่า Default Clock ไว้เร็วมากระดับ 1 GHz (1 ns) ทำให้คำนวณค่า Setup/Recovery/Min Pulse Width Slack ติดลบ ทั้งที่ความถี่ใช้งานจริงบนบอร์ดแค่ 4 Hz (250,000,000 ns) ซึ่งช้ากว่าเป็นร้อยล้านเท่าครับ',
    deep: 'ข้อมูลจริงจากรายงาน Quartus 19.1 (Cyclone V): Logic Utilization = 10 ALMs (<1%), Total Registers = 12, Total Pins = 11 ส่วน Timing Analyzer Slack ติดลบอยู่ที่ Setup -0.687 ns, Recovery -0.770 ns, Min Pulse Width -0.724 ns และยังไม่ได้กำหนด Pin Assignment หรือทดสอบบนบอร์ด FPGA จริง',
    keys: 'No .sdc constraint, Default 1 GHz clock vs 4 Hz real board, 10 ALMs / 12 Regs'
  },
  {
    cat: 'sim',
    q: '28. การทดสอบ Master Reset (RST_N) ใน Waveform.vwf ทดสอบกี่แบบ และผลเป็นอย่างไร?',
    short: 'ทดสอบครบ 3 สถานการณ์ครับ: (1) ช่วงเริ่มต้น 0–100 ns ล้างระบบเข้า S0, (2) กด Reset ที่ 15,000 ns ขณะ LED_N ติดค้างอยู่ (S6) → ดับทันทีเป็น S0, และ (3) กด Reset กลางตัวอักษรที่ 17,700 ns → ล้างกลับ S0 ทันทีโดยไม่ค้างเศษตัวอักษรเดิมครับ',
    deep: 'เนื่องจาก RST_N ต่อเข้าขา CLRN (Asynchronous Active-LOW) ของ 74175 (STATE_FF) พอ RST_N ตกเป็น 0 ที่ 15,000 ns (ซึ่งไม่ใช่ขอบขาขึ้น Clock) Q2, Q1, Q0 และ LED_N จึงลงเป็น 0 ทันทีในเวลา 15,000 ns เป๊ะ ไม่ต้องรอขอบ Clock 15,050 ns',
    keys: 'Async Reset, Startup / Latched-LED / Mid-character Reset, 15,000 ns instant clear'
  },

  // --- Category 6: hw ---
  {
    cat: 'hw',
    q: '29. ผังต่อจริงใช้ IC กี่ตัว และ STM32 ทำหน้าที่อะไร?',
    short: 'ใช้ 24 IC บน 6 แผ่น ได้แก่ LS74A ×1, LS161A ×2, LS175 ×1, LS138 ×1, HC14 ×1, LS04 ×3, LS08 ×5 และ LS32 ×10 ส่วน STM32 สร้าง Clock 4 Hz',
    deep: 'ดูเบอร์และตำแหน่ง L1–R3 ในแท็บ 8 ขา PA8 ส่ง Clock ให้ RX_FF, PRESS_COUNT, PAUSE_COUNT และ STATE_FF อุปกรณ์บน Breadboard รับผิดชอบการถอดรหัสทั้งหมด',
    keys: '24 IC, STM32F103C8T6, PA8, 4 Hz'
  },
  {
    cat: 'hw',
    q: '30. ปัญหา Switch Bounce คืออะไร และในวงจรจริงต้องทำ Debounce ให้ปุ่ม Morse_In กับ RST_N ต่างกันอย่างไร?',
    short: 'ปุ่ม Morse มีตัวต้านทานดึงลงและตัวเก็บประจุที่อินพุต ตามด้วย 74HC14 สองเกตเพื่อรักษาขั้วกดเป็น HIGH ส่วน RST_N มีตัวต้านทานดึงขึ้นและปุ่มกดลงกราวด์',
    deep: 'ตรวจ PULSE ที่ขอบปล่อย Morse และยืนยันว่าระหว่างกด Reset ขา 1 ของ 74LS175 เป็น LOW ผลของการเด้งและขอบสัญญาณต้องวัดจากปุ่มจริง',
    keys: '74HC14, 10 kΩ, 100 nF, RST_N active-low'
  },
  {
    cat: 'hw',
    q: '31. สร้าง Clock และจ่ายไฟสำหรับสาธิตอย่างไร?',
    short: 'ลงโปรแกรม STM32 บนบอร์ดที่แยกจาก Breadboard ผ่าน ST-LINK/V2 ให้ PA8 สลับ HIGH/LOW ทุก 125 ms เมื่อถอดคอมพิวเตอร์และ ST-LINK แล้วจึงต่อชุดทดลองและจ่ายไฟจากที่ชาร์จ 5 V',
    deep: 'ใช้แหล่งจ่าย 5 V แหล่งเดียวและกราวด์ร่วม PA8 เป็นสัญญาณ 3.3 V เข้าขา Clock ของ LS ทั้งสี่ตัว ตรวจกราวด์ ระดับแรงดัน และความถี่ที่ขารับจริง',
    keys: 'STM32F103C8T6, ST-LINK/V2, PA8, 4 Hz, 5 V, common GND'
  },
  {
    cat: 'hw',
    q: '32. ถ้าต่อ Breadboard เสร็จแล้วเปิดไฟแต่ LED ไม่ติดหรือรวน จะไล่ Debug ทีละขั้นอย่างไร?',
    short: 'ไล่จากราง 5 V/GND ทุกบอร์ด ไปยัง Clock 4 Hz, RST_N, PULSE และ X1/X0 จากนั้นตรวจ Q2Q1Q0 และสัญญาณที่ S6/S7',
    deep: 'เมื่ออยู่ S6 หรือ S7 ให้วัดที่ 74LS138 ขา 9 หรือ 7 ตามลำดับ ขานั้นต้องลง LOW ตรวจเส้นทางจาก +5 V ผ่าน R 1.5 kΩ ไปขา A ของ LED แล้วตรวจว่าขา K ถึงขาเอาต์พุตของตัวถอดรหัส',
    keys: 'LED_N, LED_C, S6, S7, Y6N, Y7N, R 1.5 kΩ, 74LS138'
  }
];

let currentQaCat = 'all';

function setQaCat(cat) {
  currentQaCat = cat || 'all';
  document.querySelectorAll('.qa-cat-btn').forEach(b => b.classList.toggle('active', b.dataset.qacat === currentQaCat));
  renderQA();
}

function renderQA() {
  const wrap = document.getElementById('qa-list');
  const countEl = document.getElementById('qa-count');
  const searchEl = document.getElementById('qa-search');
  if (!wrap) return;

  const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
  const catNames = {
    arch: '1. โจทย์ & สถาปัตยกรรม',
    fsm: '2. State / Table / K-Map',
    bdf: '3. ผัง Quartus (สาย & FF)',
    moore: '4. Pure Moore & จุดวัดดับไฟ',
    sim: '5. Simulation & Timing',
    hw: '6. Breadboard & แก้ปัญหา'
  };

  const filtered = QA_ITEMS.filter(item => {
    if (currentQaCat !== 'all' && item.cat !== currentQaCat) return false;
    if (!q) return true;
    const hay = `${item.q} ${item.short} ${item.deep} ${item.keys}`.toLowerCase();
    return hay.includes(q);
  });

  if (countEl) {
    countEl.textContent = `แสดง ${filtered.length} จาก ${QA_ITEMS.length} คำถามสัมภาษณ์`;
  }

  if (!filtered.length) {
    wrap.innerHTML = '<div style="padding:16px;text-align:center;color:#64748b;">ไม่พบคำถามที่ค้นหา — ลองคำว่า <code>Pure Moore</code>, <code>74161</code>, <code>S2</code>, <code>TRAP</code>, <code>PULSE</code> หรือ <code>STM32</code></div>';
    return;
  }

  wrap.innerHTML = filtered.map(item => `
    <div class="qa-item">
      <button type="button" class="qa-q" onclick="this.parentElement.classList.toggle('open')">
        <span><span class="badge badge-blue" style="margin-right:6px;font-size:0.72rem;">${catNames[item.cat]}</span>${item.q}</span>
        <span>▼</span>
      </button>
      <div class="qa-a">
        <div style="margin-bottom:8px;"><strong>🎯 คำตอบสั้นกระชับ (พูดตอนสัมภาษณ์ 15 วินาที):</strong><br>${item.short}</div>
        <div style="margin-bottom:8px; padding:8px 10px; background:#f8fafc; border-left:3px solid #2563eb; border-radius:4px;"><strong>🔍 อธิบายเจาะลึก (กรณีอาจารย์ถามซักต่อ):</strong><br>${item.deep}</div>
        <div style="font-size:0.8rem; color:#047857;"><strong>🔑 คีย์เวิร์ดสำคัญที่ควรพูด:</strong> <code>${item.keys}</code></div>
      </div>
    </div>
  `).join('');
}

function initQA() {
  const bar = document.getElementById('qa-cat-bar');
  if (bar) {
    bar.innerHTML = QA_CATS.map(c =>
      `<button type="button" class="glossary-cat-btn qa-cat-btn${c.id === 'all' ? ' active' : ''}" data-qacat="${c.id}" onclick="setQaCat('${c.id}')">${c.label}</button>`
    ).join('');
  }
  renderQA();
}

// ============================================================================
// TAB 5: QUARTUS .BDF K-MAP SOP ALTERNATIVE GATE-LEVEL SCHEMATIC RENDERER
// ============================================================================
function renderQuartusSchematic(view = 'overview') {
  const box = document.getElementById('quartus-svg-box');
  if (!box) return;

  const drawGateBlock = (title, color, terms, outName, ffName, extraOutputs = []) => {
    const rowH = 54;
    const totalRows = terms.length + extraOutputs.length;
    const H = Math.max(320, totalRows * rowH + 75);
    const orY = 55 + ((terms.length - 1) * rowH) / 2;
    let svg = `<svg viewBox="0 0 880 ${H}" width="100%" style="min-width:640px; height:auto;">
      <defs>
        <marker id="qarr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
        </marker>
      </defs>
      <rect x="8" y="8" width="864" height="${H - 16}" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" />
      <text x="24" y="34" fill="${color}" font-size="14" font-weight="800">${title}</text>`;

    terms.forEach((t, i) => {
      const y = 62 + i * rowH;
      const gName = `and${t.ins.length}`;
      svg += `<rect x="24" y="${y - 17}" width="215" height="34" rx="6" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.2" />`;
      svg += `<text x="34" y="${y + 4}" font-size="11.5" font-weight="700" fill="#1e3a8a" class="mono">${t.ins.join(', ')}</text>`;
      svg += `<line x1="239" y1="${y}" x2="282" y2="${y}" stroke="#334155" stroke-width="1.8" marker-end="url(#qarr)" />`;
      svg += `<path d="M 285 ${y - 18} L 345 ${y - 18} A 18 18 0 0 1 345 ${y + 18} L 285 ${y + 18} Z" fill="#fff" stroke="${color}" stroke-width="2" />`;
      svg += `<text x="320" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${color}">${gName}</text>`;
      if (t.share) {
        svg += `<text x="372" y="${y - 8}" font-size="9.5" font-weight="700" fill="#059669">${t.share}</text>`;
      }
      const busX = 480 + (i % 3) * 14;
      const targetY = orY - 26 + (i / Math.max(1, terms.length - 1)) * 52;
      svg += `<path d="M 363 ${y} L ${busX} ${y} L ${busX} ${targetY} L 548 ${targetY}" fill="none" stroke="#475569" stroke-width="1.6" />`;
    });

    const orLabel = terms.length === 5 ? 'or5 (or4+or2)' : `or${terms.length}`;
    svg += `<rect x="550" y="${orY - 38}" width="92" height="76" rx="14" fill="#fff" stroke="#7c3aed" stroke-width="2.4" />`;
    svg += `<text x="596" y="${orY - 4}" text-anchor="middle" font-size="12" font-weight="800" fill="#6d28d9">${orLabel}</text>`;
    svg += `<text x="596" y="${orY + 14}" text-anchor="middle" font-size="9.5" fill="#64748b">SOP Sum</text>`;

    svg += `<line x1="642" y1="${orY}" x2="704" y2="${orY}" stroke="#1e40af" stroke-width="2.2" marker-end="url(#qarr)" />`;
    svg += `<text x="673" y="${orY - 8}" text-anchor="middle" font-size="11" font-weight="800" fill="#1e40af">${outName}</text>`;

    svg += `<rect x="708" y="${orY - 48}" width="144" height="96" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="2.2" />`;
    svg += `<text x="780" y="${orY - 26}" text-anchor="middle" font-size="12" font-weight="800" fill="#065f46">${ffName} (dff)</text>`;
    svg += `<text x="718" y="${orY + 2}" font-size="10.5" font-weight="700" fill="#0f172a">D ← ${outName}</text>`;
    svg += `<text x="718" y="${orY + 18}" font-size="10" fill="#475569">CLK ← CLK</text>`;
    svg += `<text x="718" y="${orY + 33}" font-size="9.5" fill="#dc2626">CLRN←RST_N | PRN←VCC</text>`;

    extraOutputs.forEach((eo, j) => {
      const y = 62 + (terms.length + j) * rowH + 14;
      svg += `<rect x="24" y="${y - 17}" width="215" height="34" rx="6" fill="#ecfdf5" stroke="#6ee7b7" stroke-width="1.4" />`;
      svg += `<text x="34" y="${y + 4}" font-size="11.5" font-weight="700" fill="#065f46" class="mono">${eo.ins.join(', ')}</text>`;
      svg += `<line x1="239" y1="${y}" x2="282" y2="${y}" stroke="#059669" stroke-width="1.8" marker-end="url(#qarr)" />`;
      svg += `<path d="M 285 ${y - 18} L 345 ${y - 18} A 18 18 0 0 1 345 ${y + 18} L 285 ${y + 18} Z" fill="#fff" stroke="#059669" stroke-width="2" />`;
      svg += `<text x="320" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#059669">and3</text>`;
      svg += `<line x1="363" y1="${y}" x2="546" y2="${y}" stroke="#059669" stroke-width="2" marker-end="url(#qarr)" />`;
      svg += `<rect x="550" y="${y - 17}" width="180" height="34" rx="6" fill="${eo.bg}" stroke="${eo.stroke}" stroke-width="2" />`;
      svg += `<text x="640" y="${y + 4}" text-anchor="middle" font-size="12" font-weight="800" fill="${eo.stroke}">OUTPUT PIN: ${eo.name}</text>`;
    });

    svg += `</svg>`;
    return svg;
  };

  if (view === 'overview') {
    box.innerHTML = `<svg viewBox="0 0 900 310" width="100%" style="min-width:660px; height:auto;">
      <defs>
        <marker id="qarr0" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#1e40af" />
        </marker>
      </defs>
      <rect x="6" y="6" width="888" height="298" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" />
      <text x="20" y="30" fill="#1e40af" font-size="13.5" font-weight="800">แผนผังทางเลือกแบบ K-Map SOP (.bdf Layout) — ใช้ Named Wires</text>

      <rect x="20" y="48" width="175" height="238" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.8" />
      <text x="107" y="70" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1d4ed8">โซน 1: Input &amp; 5× NOT</text>
      <text x="32" y="96" font-size="10.5" font-weight="700" class="mono">INPUT: CLK, RST_N</text>
      <text x="32" y="116" font-size="10.5" font-weight="700" class="mono">INPUT: X1, X0</text>
      <rect x="32" y="130" width="150" height="142" rx="6" fill="#fff" stroke="#93c5fd" />
      <text x="42" y="150" font-size="10.5" font-weight="700" fill="#0f172a">5× not primitives:</text>
      <text x="42" y="170" font-size="10.5" class="mono" fill="#1e40af">Q2 → [not] → Q2_N</text>
      <text x="42" y="190" font-size="10.5" class="mono" fill="#1e40af">Q1 → [not] → Q1_N</text>
      <text x="42" y="210" font-size="10.5" class="mono" fill="#1e40af">Q0 → [not] → Q0_N</text>
      <text x="42" y="230" font-size="10.5" class="mono" fill="#1e40af">X1 → [not] → X1_N</text>
      <text x="42" y="250" font-size="10.5" class="mono" fill="#1e40af">X0 → [not] → X0_N</text>

      <rect x="225" y="48" width="235" height="238" rx="8" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.8" />
      <text x="342" y="70" text-anchor="middle" font-size="11.5" font-weight="800" fill="#6d28d9">โซน 2: Next-State Logic</text>
      <rect x="240" y="84" width="205" height="54" rx="6" fill="#fff" stroke="#a78bfa" />
      <text x="342" y="106" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e40af">บล็อก D2 (8 AND → or8)</text>
      <text x="342" y="124" text-anchor="middle" font-size="9.5" fill="#475569">1×and2, 6×and3, 1×and4</text>

      <rect x="240" y="150" width="205" height="54" rx="6" fill="#fff" stroke="#a78bfa" />
      <text x="342" y="172" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0284c7">บล็อก D1 (5 AND → or5)</text>
      <text x="342" y="190" text-anchor="middle" font-size="9.5" fill="#475569">1×and3, 3×and4, 1×and5</text>

      <rect x="240" y="216" width="205" height="54" rx="6" fill="#fff" stroke="#a78bfa" />
      <text x="342" y="238" text-anchor="middle" font-size="11.5" font-weight="800" fill="#7c3aed">บล็อก D0 (6 AND → or6)</text>
      <text x="342" y="256" text-anchor="middle" font-size="9.5" fill="#475569">2×and2, 3×and3, 1×and4</text>

      <rect x="495" y="48" width="185" height="238" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.8" />
      <text x="587" y="70" text-anchor="middle" font-size="11.5" font-weight="800" fill="#065f46">โซน 3: State Register (3× dff)</text>
      <rect x="512" y="84" width="150" height="54" rx="6" fill="#fff" stroke="#10b981" />
      <text x="587" y="106" text-anchor="middle" font-size="11.5" font-weight="800">FF_Q2 (dff)</text>
      <text x="587" y="124" text-anchor="middle" font-size="9.5" class="mono">D=D2 → Q=Q2</text>

      <rect x="512" y="150" width="150" height="54" rx="6" fill="#fff" stroke="#10b981" />
      <text x="587" y="172" text-anchor="middle" font-size="11.5" font-weight="800">FF_Q1 (dff)</text>
      <text x="587" y="190" text-anchor="middle" font-size="9.5" class="mono">D=D1 → Q=Q1</text>

      <rect x="512" y="216" width="150" height="54" rx="6" fill="#fff" stroke="#10b981" />
      <text x="587" y="238" text-anchor="middle" font-size="11.5" font-weight="800">FF_Q0 (dff)</text>
      <text x="587" y="256" text-anchor="middle" font-size="9.5" class="mono">D=D0 → Q=Q0</text>
      <text x="587" y="281" text-anchor="middle" font-size="9.5" font-weight="700" fill="#dc2626">ทุกตัว: PRN=VCC, CLRN=RST_N</text>

      <rect x="710" y="48" width="170" height="238" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="1.8" />
      <text x="795" y="70" text-anchor="middle" font-size="11.5" font-weight="800" fill="#b45309">โซน 4: Pure Moore LEDs</text>
      <rect x="724" y="92" width="142" height="68" rx="6" fill="#ecfdf5" stroke="#059669" />
      <text x="795" y="116" text-anchor="middle" font-size="11.5" font-weight="800" fill="#065f46">LED_N (and3)</text>
      <text x="795" y="136" text-anchor="middle" font-size="10" class="mono">Q2, Q1, Q0_N</text>

      <rect x="724" y="182" width="142" height="68" rx="6" fill="#f0f9ff" stroke="#0284c7" />
      <text x="795" y="206" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0369a1">LED_C (and3)</text>
      <text x="795" y="226" text-anchor="middle" font-size="10" class="mono">Q2, Q1, Q0</text>

      <line x1="195" y1="167" x2="222" y2="167" stroke="#1e40af" stroke-width="2" marker-end="url(#qarr0)" />
      <line x1="445" y1="111" x2="509" y2="111" stroke="#1e40af" stroke-width="2" marker-end="url(#qarr0)" />
      <line x1="445" y1="177" x2="509" y2="177" stroke="#1e40af" stroke-width="2" marker-end="url(#qarr0)" />
      <line x1="445" y1="243" x2="509" y2="243" stroke="#1e40af" stroke-width="2" marker-end="url(#qarr0)" />
      <line x1="680" y1="167" x2="707" y2="167" stroke="#1e40af" stroke-width="2" marker-end="url(#qarr0)" />
    </svg>`;
  } else if (view === 'd2') {
    box.innerHTML = drawGateBlock(
      'บล็อก D2 — 8 Product Terms (1×and2 + 6×and3 + 1×and4 → or8 → FF_Q2.D)',
      '#1e40af',
      [
        { ins: ['Q2', 'X1_N'] },
        { ins: ['Q0_N', 'X1_N', 'X0'], share: '★ แชร์สายไป D0 ได้' },
        { ins: ['Q1', 'X1_N', 'X0'] },
        { ins: ['Q1', 'Q0_N', 'X0'] },
        { ins: ['Q2', 'Q1', 'X0'] },
        { ins: ['Q2', 'Q0_N', 'X0'] },
        { ins: ['Q2', 'Q1_N', 'X0_N'] },
        { ins: ['Q2_N', 'Q0', 'X1', 'X0_N'] }
      ],
      'D2', 'FF_Q2'
    );
  } else if (view === 'd1') {
    box.innerHTML = drawGateBlock(
      'บล็อก D1 — 5 Product Terms (1×and3 + 3×and4 + 1×and5 → or5 → FF_Q1.D)',
      '#0284c7',
      [
        { ins: ['Q1', 'X1_N', 'X0_N'] },
        { ins: ['Q2_N', 'Q1', 'Q0_N', 'X1'] },
        { ins: ['Q2', 'Q1', 'X1', 'X0'] },
        { ins: ['Q2', 'Q0_N', 'X1', 'X0'] },
        { ins: ['Q2_N', 'Q1_N', 'Q0', 'X1_N', 'X0'] }
      ],
      'D1', 'FF_Q1'
    );
  } else {
    box.innerHTML = drawGateBlock(
      'บล็อก D0 (6 Product Terms → or6 → FF_Q0.D) และ Output Decoder (LED_N, LED_C)',
      '#7c3aed',
      [
        { ins: ['X1', 'X0_N'] },
        { ins: ['Q0', 'X0_N'] },
        { ins: ['Q0_N', 'X1_N', 'X0'], share: '★ ดึงสายจาก D2 ได้เลย' },
        { ins: ['Q2', 'X1_N', 'X0'] },
        { ins: ['Q2', 'Q1_N', 'Q0_N', 'X0'] },
        { ins: ['Q2', 'Q1', 'Q0'], share: '★ ใช้เป็น LED_C ได้เลย!' }
      ],
      'D0', 'FF_Q0',
      [
        { name: 'LED_N', ins: ['Q2', 'Q1', 'Q0_N'], bg: '#ecfdf5', stroke: '#059669' },
        { name: 'LED_C', ins: ['Q2', 'Q1', 'Q0'], bg: '#f0f9ff', stroke: '#0284c7' }
      ]
    );
  }
}

document.querySelectorAll('.q-view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.q-view-btn').forEach(b => b.classList.remove('btn-primary'));
    btn.classList.add('btn-primary');
    renderQuartusSchematic(btn.dataset.qview);
  });
});

// ============================================================================
// INIT ALL
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  runSelfAudit();
  initIdTable();
  initMorseKey();
  renderTruthTable('all');
  const filterEl = document.getElementById('filter-state');
  if (filterEl) filterEl.addEventListener('change', e => renderTruthTable(e.target.value));
  renderKmap();
  renderQuartusSchematic('overview');
  document.getElementById('verilog-rtl').textContent = VERILOG_RTL;
  document.getElementById('verilog-tb').textContent = VERILOG_TB;
  renderStaticTiming();
  initQA();
  updateSimUI();
});
