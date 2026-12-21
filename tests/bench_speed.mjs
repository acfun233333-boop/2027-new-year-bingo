import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bingo = require('../app.js');

// Deterministic Mulberry32 PRNG for reproducible benchmarks
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Exact Baseline Implementations (verbatim from pre-upgrade app.js) ---
function baselineCountBingos(stamped) {
  const lines = [
    [0,1,2,3,4],[5,6,7,8,9],[10,11,12,13,14],[15,16,17,18,19],[20,21,22,23,24],
    [0,5,10,15,20],[1,6,11,16,21],[2,7,12,17,22],[3,8,13,18,23],[4,9,14,19,24],
    [0,6,12,18,24],[4,8,12,16,20]
  ];
  return lines.filter((line) => line.every((i) => stamped.has(i))).length;
}

function baselineGenerateCard(tiles, rng) {
  const a = tiles.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const picked = a.slice(0, 24);
  return picked.slice(0, 12).concat(['2027 FREE ⭐'], picked.slice(12));
}

function baselineWrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  });
  if (cur) lines.push(cur);
  const totalH = lines.length * lineH;
  let cy = y - totalH / 2 + lineH / 2;
  lines.slice(0, 4).forEach((ln) => { ctx.fillText(ln, x, cy); cy += lineH; });
}

function makeMockDom() {
  let domOps = 0;
  const makeNode = (tag) => {
    const cls = new Set();
    return {
      tagName: tag, value: '', textContent: '', className: '', dataset: {},
      children: [],
      set innerHTML(v) { domOps++; this.children.length = 0; },
      classList: { toggle(k, force) { domOps++; if (force) cls.add(k); else cls.delete(k); } },
      addEventListener() { domOps++; },
      appendChild(c) { domOps++; this.children.push(c); }
    };
  };
  const els = new Map([
    ['bingoGrid', makeNode('DIV')], ['bingoStage', makeNode('DIV')],
    ['cardTitleInput', makeNode('INPUT')], ['bingoStatus', makeNode('DIV')],
    ['toastMsg', makeNode('DIV')], ['btnEditMode', makeNode('BUTTON')],
    ['btnShuffle', makeNode('BUTTON')], ['btnDownload', makeNode('BUTTON')],
    ['btnShare', makeNode('BUTTON')]
  ]);
  const doc = {
    getElementById: (id) => els.get(id) || null,
    querySelectorAll: () => [],
    createElement: (tag) => { domOps++; return makeNode(tag); },
    createDocumentFragment: () => {
      const frag = { children: [], appendChild(c) { this.children.push(c); } };
      return frag;
    }
  };
  const win = { location: { search: '', origin: 'https://example.com', pathname: '/' }, prompt: () => null };
  return { doc, win, els, getOps: () => domOps, resetOps: () => { domOps = 0; } };
}

function timeFn(fn, warmup, iters) {
  for (let i = 0; i < warmup; i++) fn();
  const t0 = performance.now();
  let sink = 0;
  for (let i = 0; i < iters; i++) sink += fn() | 0;
  const ms = performance.now() - t0;
  if (sink === -999999999) console.log(sink);
  return ms;
}

const results = [];

// === Benchmark 1: countBingos + countStampedNonFree ===
{
  const rng = mulberry32(202701);
  const N = 4096;
  const masks = new Uint32Array(N);
  const sets = new Array(N);
  for (let i = 0; i < N; i++) {
    const m = ((rng() * 0x2000000) >>> 0) | bingo.FREE_BIT;
    masks[i] = m;
    sets[i] = new Set(bingo.maskToIndices(m));
    assert.equal(bingo.countBingos(m), baselineCountBingos(sets[i]));
    assert.equal(bingo.countStampedNonFree(m), sets[i].size - 1);
  }
  const iters = 150;
  const baseMs = timeFn(() => {
    let s = 0;
    for (let i = 0; i < N; i++) s += baselineCountBingos(sets[i]) + (sets[i].size - 1);
    return s;
  }, 5, iters);
  const optMs = timeFn(() => {
    let s = 0;
    for (let i = 0; i < N; i++) s += bingo.countBingos(masks[i]) + bingo.countStampedNonFree(masks[i]);
    return s;
  }, 5, iters);
  results.push({ name: '1. countBingos + stampedCount (614k evals)', baseMs, optMs, speedup: baseMs / optMs });
}

// === Benchmark 2: DOM Click-to-Stamp Toggle (10,000 user clicks) ===
{
  const clicks = 10000;
  const clickSeq = Array.from({ length: clicks }, (_, i) => {
    const idx = i % 24;
    return idx >= 12 ? idx + 1 : idx;
  });

  // Baseline DOM render loop
  const bDom = makeMockDom();
  const bGrid = bDom.els.get('bingoGrid'), bStatus = bDom.els.get('bingoStatus');
  const bCells = bingo.generateCard('aesthetic', mulberry32(1));
  const bStamped = new Set([12]);
  function baselineRender() {
    bGrid.innerHTML = '';
    bCells.forEach((txt, i) => {
      const div = bDom.doc.createElement('div');
      div.className = 'bcell' + (i === 12 ? ' free' : '') + (bStamped.has(i) && i !== 12 ? ' stamped' : '');
      div.textContent = txt;
      div.addEventListener('click', () => {});
      bGrid.appendChild(div);
    });
    const b = baselineCountBingos(bStamped);
    bStatus.textContent = `Stamped: ${bStamped.size - 1}/24  •  Completed BINGOs: ${b} ${b > 0 ? '🎉' : ''}`;
  }
  baselineRender();
  bDom.resetOps();
  const t0b = performance.now();
  for (let i = 0; i < clicks; i++) {
    const idx = clickSeq[i];
    if (bStamped.has(idx)) bStamped.delete(idx); else bStamped.add(idx);
    baselineRender();
  }
  const baseMs = performance.now() - t0b;
  const baseDomOps = bDom.getOps();

  // Optimized pooled DOM app
  const oDom = makeMockDom();
  const app = bingo.createBingoApp(oDom.doc, oDom.win);
  oDom.resetOps();
  const t0o = performance.now();
  for (let i = 0; i < clicks; i++) app.toggleCell(clickSeq[i]);
  const optMs = performance.now() - t0o;
  const optDomOps = oDom.getOps();
  assert.equal(oDom.els.get('bingoStatus').textContent, bStatus.textContent);
  results.push({
    name: `2. DOM stamp toggle (${clicks} clicks; DOM ops ${baseDomOps} -> ${optDomOps})`,
    baseMs, optMs, speedup: baseMs / optMs
  });
}

// === Benchmark 3: Card Shuffle / Generation (100,000 cards) ===
{
  const tiles = bingo.DECKS.aesthetic.tiles;
  const iters = 100000;
  const rng1 = mulberry32(42), rng2 = mulberry32(42);
  const baseMs = timeFn(() => baselineGenerateCard(tiles, rng1).length, 1000, iters);
  const optMs = timeFn(() => bingo.generateCard('aesthetic', rng2).length, 1000, iters);
  results.push({ name: '3. generateCard shuffle (100k cards)', baseMs, optMs, speedup: baseMs / optMs });
}

// === Benchmark 4: Story PNG wrapText (5,000 full 25-tile exports) ===
{
  const cards = Object.keys(bingo.DECKS).map((k) => bingo.generateCard(k, mulberry32(7)));
  let baseMeasureCalls = 0, optMeasureCalls = 0;
  const makeCtx = (onMeasure) => ({
    font: '700 23px "Segoe UI", sans-serif',
    measureText(s) {
      onMeasure();
      let w = 0;
      for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 23 : 10.2;
      return { width: w };
    },
    fillText() {}
  });
  const bCtx = makeCtx(() => { baseMeasureCalls++; });
  const oCtx = makeCtx(() => { optMeasureCalls++; });
  const exportsCount = 5000;
  const t0b = performance.now();
  for (let e = 0; e < exportsCount; e++) {
    const c = cards[e % cards.length];
    for (let i = 0; i < 25; i++) baselineWrapText(bCtx, c[i], 100, 100, 149, 28);
  }
  const baseMs = performance.now() - t0b;

  const t0o = performance.now();
  const sharedCache = new Map();
  for (let e = 0; e < exportsCount; e++) {
    const c = cards[e % cards.length];
    for (let i = 0; i < 25; i++) bingo.wrapText(oCtx, c[i], 100, 100, 149, 28, 4, sharedCache);
  }
  const optMs = performance.now() - t0o;
  results.push({
    name: `4. Story PNG wrapText (5k cards; measureText ${baseMeasureCalls} -> ${optMeasureCalls})`,
    baseMs, optMs, speedup: baseMs / optMs
  });
}

console.log('=== 2027 New Year Bingo Performance Benchmark (Before vs After) ===');
for (const r of results) {
  console.log(`${r.name}\n  BEFORE: ${r.baseMs.toFixed(2)} ms | AFTER: ${r.optMs.toFixed(2)} ms | SPEEDUP: ${r.speedup.toFixed(1)}x`);
}
