import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bingo = require('../app.js');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

// --- Zero-Dependency Deterministic PRNG (Mulberry32) + Counterexample Shrinker ---
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function shrinkCandidates(val) {
  const out = [];
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val !== 0) out.push(0);
    if (Math.abs(val) > 1) out.push(Math.trunc(val / 2));
    if (val > 0) out.push(val - 1);
    if (val < 0) out.push(val + 1);
  } else if (typeof val === 'string') {
    if (val.length > 0) {
      out.push('');
      const half = Math.floor(val.length / 2);
      if (half > 0) { out.push(val.slice(0, half)); out.push(val.slice(half)); }
      if (val.length > 1) out.push(val.slice(0, -1));
    }
  } else if (Array.isArray(val)) {
    if (val.length > 0) {
      out.push([]);
      const half = Math.floor(val.length / 2);
      if (half > 0) { out.push(val.slice(0, half)); out.push(val.slice(half)); }
      out.push(val.slice(0, -1));
      for (let i = 0; i < Math.min(val.length, 6); i++) {
        for (const sub of shrinkCandidates(val[i]).slice(0, 2)) {
          const copy = val.slice();
          copy[i] = sub;
          out.push(copy);
        }
      }
    }
  } else if (val && typeof val === 'object') {
    for (const k of Object.keys(val)) {
      for (const sub of shrinkCandidates(val[k]).slice(0, 2)) {
        out.push({ ...val, [k]: sub });
      }
    }
  }
  return out;
}

function forAll(label, seed, trials, gen, prop) {
  const rng = mulberry32(seed);
  for (let t = 0; t < trials; t++) {
    const input = gen(rng, t);
    try {
      prop(input, t);
    } catch (err) {
      let minimal = input;
      let minErr = err;
      for (let step = 0; step < 30; step++) {
        let shrunk = false;
        for (const cand of shrinkCandidates(minimal)) {
          try { prop(cand, t); }
          catch (candErr) { minimal = cand; minErr = candErr; shrunk = true; break; }
        }
        if (!shrunk) break;
      }
      assert.fail(`[PBT:${label}] failed on seed=${seed} trial=${t}\nMinimal counterexample: ${JSON.stringify(minimal)}\nReason: ${minErr.message}`);
    }
  }
}

const ALPHABET = [
  'a', 'Z', '0', ' ', '\t', '\n', '\x00', '\x1F', '\x7F',
  '<', '>', '"', "'", '&', ',', ';', '=', '+', '/', '_', '-', '|',
  '✨', '🎉', '❤️', '💪', '⭐', '中', '文', '日', '本', 'ñ', 'ç', 'é',
  '\uD800', '\uDFFF', '🚀'
];

function genWeirdString(rng, maxLen = 80) {
  const len = randInt(rng, 0, maxLen);
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[randInt(rng, 0, ALPHABET.length - 1)];
  return s;
}

function hasLoneSurrogate(str) {
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF) {
      const n = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (n >= 0xDC00 && n <= 0xDFFF) i++;
      else return true;
    } else if (c >= 0xDC00 && c <= 0xDFFF) {
      return true;
    }
  }
  return false;
}

function refCountBingos(mask) {
  const m = mask & bingo.FULL_MASK;
  let n = 0;
  for (let i = 0; i < bingo.BINGO_MASKS.length; i++) {
    const lm = bingo.BINGO_MASKS[i];
    if ((m & lm) === lm) n++;
  }
  return n;
}

function refPopcount(mask) {
  let m = mask & bingo.FULL_MASK, c = 0;
  for (let i = 0; i < 25; i++) c += (m >>> i) & 1;
  return c;
}

// ============================================================================
// Property 1: Bitmask countBingos, popcount25, monotonicity, and line-degree bounds
// ============================================================================
test('PBT: countBingos & popcount25 match reference, are monotone, and obey exact degree delta bounds', () => {
  const degree = new Uint8Array(25);
  for (let i = 0; i < 25; i++) {
    let d = 0;
    for (const lm of bingo.BINGO_MASKS) if ((lm >>> i) & 1) d++;
    degree[i] = d;
  }
  assert.equal(degree[12], 4);
  assert.equal(degree.reduce((a, b) => a + b, 0), 60);

  forAll('bitmask-algebra', 202701, 2000, (rng) => ({
    m1: (rng() * 0x4000000) | 0,
    m2: (rng() * 0x4000000) | 0,
    bit: randInt(rng, 0, 24)
  }), ({ m1, m2, bit }) => {
    const c1 = bingo.countBingos(m1);
    assert.equal(c1, refCountBingos(m1));
    assert.ok(c1 >= 0 && c1 <= 12);
    assert.equal(bingo.popcount25(m1), refPopcount(m1));

    // Monotonicity: m1 <= (m1 | m2) => countBingos(m1) <= countBingos(m1 | m2)
    const union = (m1 & bingo.FULL_MASK) | (m2 & bingo.FULL_MASK);
    assert.ok(bingo.countBingos(union) >= c1);

    // Single-bit flip delta <= incidence degree[bit]
    const withBit = (m1 & bingo.FULL_MASK) | (1 << bit);
    const delta = bingo.countBingos(withBit) - c1;
    assert.ok(delta >= 0 && delta <= degree[bit]);
  });

  // Edge values: 0, negative, huge, FULL_MASK, NaN, Infinity
  assert.equal(bingo.countBingos(0), 0);
  assert.equal(bingo.countBingos(bingo.FULL_MASK), 12);
  assert.equal(bingo.countBingos(-1), 12);
  assert.equal(bingo.popcount25(0), 0);
  assert.equal(bingo.popcount25(bingo.FULL_MASK), 25);
});

// ============================================================================
// Property 2: Stamp normalization & toggleStamp invariants (fixes s=[] -> -1/24 & bad indices)
// ============================================================================
test('PBT: normalizeStampMask & toggleStamp preserve center FREE bit, bounds [0..24], and involution', () => {
  forAll('stamp-normalization', 202702, 1000, (rng) => {
    const mode = randInt(rng, 0, 4);
    if (mode === 0) return Array.from({ length: randInt(rng, 0, 40) }, () => {
      const k = randInt(rng, 0, 6);
      if (k === 0) return randInt(rng, -50, 60);
      if (k === 1) return rng() * 25;
      if (k === 2) return NaN;
      if (k === 3) return Infinity;
      if (k === 4) return '12';
      if (k === 5) return null;
      return randInt(rng, 0, 24);
    });
    if (mode === 1) return randInt(rng, -100000, 0x4000000);
    if (mode === 2) return NaN;
    if (mode === 3) return new Set([randInt(rng, -5, 30), 12, 'bad']);
    return null;
  }, (raw) => {
    const mask = bingo.normalizeStampMask(raw);
    assert.equal(mask & bingo.FREE_BIT, bingo.FREE_BIT, 'center FREE bit must always be set');
    assert.equal(mask & ~bingo.FULL_MASK, 0, 'no bits outside 0..24');
    const done = bingo.countStampedNonFree(mask);
    assert.ok(done >= 0 && done <= 24, `done=${done} out of [0,24]`);

    // Center FREE tile is immutable
    assert.equal(bingo.toggleStamp(mask, 12), mask);
    // Out-of-bounds / invalid indices are no-ops
    for (const bad of [-1, 25, 100, 1.5, NaN, Infinity, '3', null, undefined]) {
      assert.equal(bingo.toggleStamp(mask, bad), mask);
    }
    // Every valid non-free tile is a strict involution with |delta done| === 1
    for (let i = 0; i < 25; i++) {
      if (i === 12) continue;
      const toggled = bingo.toggleStamp(mask, i);
      assert.equal(Math.abs(bingo.countStampedNonFree(toggled) - done), 1);
      assert.equal(bingo.toggleStamp(toggled, i), mask);
    }
    // Idempotence of maskToIndices -> normalizeStampMask
    assert.equal(bingo.normalizeStampMask(bingo.maskToIndices(mask)), mask);
  });

  // Explicit regression for original Counterexamples #3 & #4
  assert.equal(bingo.countStampedNonFree(bingo.normalizeStampMask([])), 0);
  assert.equal(bingo.countStampedNonFree(bingo.normalizeStampMask([12, 99, -1, 1.5, 'x', 25, 26])), 0);
  assert.equal(bingo.countStampedNonFree(bingo.normalizeStampMask(Array.from({ length: 40 }, (_, i) => i))), 24);
});

// ============================================================================
// Property 3: Prototype-safe DECKS & THEMES lookups (fixes ?deck=constructor & th=toString)
// ============================================================================
test('PBT: resolveDeckKey & resolveThemeKey reject prototype keys and arbitrary adversarial inputs', () => {
  const protoKeys = [
    'constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty',
    'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString', '', ' ', 'unknown',
    null, undefined, 0, 123, {}, []
  ];
  for (const k of protoKeys) {
    const dk = bingo.resolveDeckKey(k);
    const tk = bingo.resolveThemeKey(k);
    assert.ok(Object.prototype.hasOwnProperty.call(bingo.DECKS, dk));
    assert.ok(Object.prototype.hasOwnProperty.call(bingo.THEMES, tk));
    const card = bingo.generateCard(k, mulberry32(1));
    assert.equal(card.length, 25);
  }
  forAll('proto-safe-lookups', 202703, 500, (rng) => genWeirdString(rng, 25), (k) => {
    const dk = bingo.resolveDeckKey(k);
    const tk = bingo.resolveThemeKey(k);
    assert.ok(Object.prototype.hasOwnProperty.call(bingo.DECKS, dk));
    assert.ok(Object.prototype.hasOwnProperty.call(bingo.THEMES, tk));
  });
});

// ============================================================================
// Property 4: Card generation uniqueness, fixed center, and adversarial RNG resilience
// ============================================================================
test('PBT: generateCard always produces 25 valid cells, fixed center FREE, and 24 unique deck tiles', () => {
  const deckKeys = Object.keys(bingo.DECKS);
  forAll('card-generation', 202704, 500, (rng) => ({
    deckKey: deckKeys[randInt(rng, 0, deckKeys.length - 1)],
    seed: randInt(rng, 1, 1000000),
    adversarial: randInt(rng, 0, 7)
  }), ({ deckKey, seed, adversarial }) => {
    let rngFn = mulberry32(seed);
    if (adversarial === 1) rngFn = () => -0.5;
    if (adversarial === 2) rngFn = () => 1.0;
    if (adversarial === 3) rngFn = () => 999;
    if (adversarial === 4) rngFn = () => NaN;
    if (adversarial === 5) rngFn = () => Infinity;
    if (adversarial === 6) rngFn = () => 0.999999999;
    const card = bingo.generateCard(deckKey, rngFn);
    assert.equal(card.length, 25);
    assert.equal(card[12], bingo.FREE_LABEL);
    const deckSet = new Set(bingo.DECKS[deckKey].tiles);
    const nonFree = card.filter((_, idx) => idx !== 12);
    assert.equal(new Set(nonFree).size, 24, 'all 24 non-free tiles must be unique');
    for (const tile of nonFree) assert.ok(deckSet.has(tile), `tile "${tile}" not in deck ${deckKey}`);
  });
});

// ============================================================================
// Property 5: sanitizeText Unicode surrogate safety, control-char stripping, and idempotence
// ============================================================================
test('PBT: sanitizeText never leaves lone surrogates or control chars, bounds code points, and is idempotent', () => {
  forAll('sanitize-text', 202705, 1000, (rng) => ({
    text: genWeirdString(rng, 100),
    maxChars: randInt(rng, 1, 60)
  }), ({ text, maxChars }) => {
    const out = bingo.sanitizeText(text, maxChars, 'FALLBACK');
    assert.equal(typeof out, 'string');
    assert.ok(out.length > 0);
    assert.equal(hasLoneSurrogate(out), false, 'lone surrogate emitted');
    assert.equal(/[\u0000-\u001F\u007F]/.test(out), false, 'control char emitted');
    assert.ok(Array.from(out).length <= maxChars);
    // Strict idempotence
    assert.equal(bingo.sanitizeText(out, maxChars, 'FALLBACK'), out);
    // Must always be encodeURIComponent-safe (no URIError!)
    assert.doesNotThrow(() => encodeURIComponent(out));
  });

  // Explicit regression for INV-6 fallback-exceeds-maxChars idempotence counterexample
  assert.equal(bingo.sanitizeText('   ', 1, 'FB'), 'F');
  assert.equal(bingo.sanitizeText(bingo.sanitizeText('   ', 1, 'FB'), 1, 'FB'), 'F');

  // Explicit regression for original Counterexample #8 (emoji surrogate split at index 48 & 26)
  const tile48 = bingo.sanitizeText('A'.repeat(47) + '🎉', 48, 'X');
  assert.equal(hasLoneSurrogate(tile48), false);
  assert.equal(Array.from(tile48).length, 48);
  assert.doesNotThrow(() => encodeURIComponent(tile48));

  const title26 = bingo.sanitizeText('B'.repeat(25) + '🎉', 26, 'X');
  assert.equal(hasLoneSurrogate(title26), false);
  assert.equal(Array.from(title26).length, 26);

  // Non-string edge inputs
  for (const bad of [null, undefined, 0, NaN, Infinity, {}, [], '   ', '\t\n\x00']) {
    assert.equal(bingo.sanitizeText(bad, 48, 'SAFE'), 'SAFE');
  }
});

// ============================================================================
// Property 6: URL Share Codec round-trip, URL-safety, legacy compat & adversarial decoding
// ============================================================================
test('PBT: encodeCard/decodeCard round-trip, URL-safety, legacy compatibility, and adversarial fuzzing', () => {
  const themes = Object.keys(bingo.THEMES);
  forAll('codec-roundtrip', 202706, 500, (rng) => ({
    title: genWeirdString(rng, 40),
    theme: themes[randInt(rng, 0, themes.length - 1)],
    cells: Array.from({ length: 25 }, () => genWeirdString(rng, 60)),
    mask: ((rng() * 0x2000000) >>> 0) | bingo.FREE_BIT
  }), (state) => {
    const encoded = bingo.encodeCard(state);
    assert.match(encoded, /^[A-Za-z0-9_-]+$/, 'base64url must contain only URL-safe chars');
    const decoded = bingo.decodeCard(encoded);
    assert.notEqual(decoded, null);
    assert.equal(decoded.theme, state.theme);
    assert.equal(decoded.mask, bingo.normalizeStampMask(state.mask));
    assert.equal(decoded.cells.length, 25);
    // Strict codec idempotence
    assert.equal(bingo.encodeCard(decoded), encoded);
    assert.deepEqual(bingo.decodeCard(bingo.encodeCard(decoded)), decoded);
  });

  // Backwards compatibility with legacy btoa(unescape(encodeURIComponent(...))) AND '+'->' ' mangling
  const legacyObj = {
    t: '我的 2027 ✨',
    th: 'rose',
    c: Array.from({ length: 25 }, (_, i) => i === 12 ? '2027 FREE ⭐' : `目标 #${i} 🎉`),
    s: [0, 6, 12, 18, 24]
  };
  const legacyB64 = Buffer.from(JSON.stringify(legacyObj), 'utf8').toString('base64');
  const spaceMangled = legacyB64.replace(/\+/g, ' ');
  const decLegacy = bingo.decodeCard(legacyB64);
  const decMangled = bingo.decodeCard(spaceMangled);
  assert.notEqual(decLegacy, null);
  assert.deepEqual(decMangled, decLegacy);
  assert.equal(decLegacy.title, '我的 2027 ✨');
  assert.equal(bingo.countBingos(decLegacy.mask), 1);

  // Adversarial payloads: XSS, CSV injection, prototype pollution, null cells, bad s, oversized, garbage
  const adversarialPayloads = [
    '', null, undefined, 123, '!!!not-base64!!!', 'A'.repeat(9000),
    Buffer.from('null').toString('base64'),
    Buffer.from('[]').toString('base64'),
    Buffer.from('{"c":[]}').toString('base64'),
    Buffer.from(JSON.stringify({
      t: '<script>alert(1)</script>',
      th: 'constructor',
      c: [null, 123, {}, '=CMD()|x', '<img src=x onerror=alert(1)>', ...Array(20).fill('ok')],
      s: [-5, 99, 1.5, '3', null]
    })).toString('base64'),
    Buffer.from(JSON.stringify({
      t: 'bad s number',
      th: '__proto__',
      c: Array(25).fill('ok'),
      s: -1
    })).toString('base64')
  ];
  for (const raw of adversarialPayloads) {
    const res = bingo.decodeCard(raw);
    if (res !== null) {
      assert.equal(res.cells.length, 25);
      for (const cell of res.cells) assert.equal(typeof cell, 'string');
      assert.ok(Object.prototype.hasOwnProperty.call(bingo.THEMES, res.theme));
      assert.equal(res.mask & bingo.FREE_BIT, bingo.FREE_BIT);
      assert.ok(bingo.countStampedNonFree(res.mask) >= 0 && bingo.countStampedNonFree(res.mask) <= 24);
    }
  }
  // Regression for numeric s=-1 in JSON
  const resNegS = bingo.decodeCard(adversarialPayloads[adversarialPayloads.length - 1]);
  assert.equal(resNegS.mask, bingo.FREE_BIT);
  assert.equal(bingo.countStampedNonFree(resNegS.mask), 0);
});

// ============================================================================
// Property 7: Canvas wrapText bounding-box containment, CJK wrapping & termination
// ============================================================================
test('PBT: computeWrappedLines & wrapText guarantee vertical/horizontal containment for ASCII, CJK, emoji, long words', () => {
  const measure = (s) => Array.from(s).reduce((w, ch) => w + (ch.codePointAt(0) > 255 ? 23 : 12), 0);
  const L = bingo.STORY_LAYOUT;
  const maxW = L.cellSize - L.cellPadX * 2; // 149px

  forAll('wrap-text', 202707, 1000, (rng) => ({
    text: genWeirdString(rng, 80),
    maxW: randInt(rng, 25, 220),
    maxLines: randInt(rng, 1, 6)
  }), ({ text, maxW: w, maxLines }) => {
    const lines = bingo.computeWrappedLines(measure, text, w, maxLines);
    assert.ok(lines.length <= maxLines, `lines=${lines.length} > maxLines=${maxLines}`);
    for (const ln of lines) {
      assert.ok(ln.length > 0);
      assert.equal(hasLoneSurrogate(ln), false);
      if (Array.from(ln).length > 1) {
        assert.ok(measure(ln) <= w, `line "${ln}" width ${measure(ln)} > maxW ${w}`);
      }
    }
  });

  // Explicit regression for Counterexamples #6 (12-word vertical overflow) & #7 (CJK horizontal overflow)
  const drawn = [];
  const ctx = {
    font: '700 23px "Segoe UI", sans-serif',
    measureText: (s) => ({ width: measure(s) }),
    fillText(t, x, y, mw) { drawn.push({ t, x, y, mw }); }
  };
  const r0 = bingo.getCellRect(0);
  bingo.wrapText(ctx, 'one two three four five six seven eight nine ten eleven twelve', r0.cx, r0.cy, maxW, L.lineH, L.maxLines);
  assert.equal(drawn.length, 4);
  for (const d of drawn) {
    assert.ok(d.y - L.lineH / 2 >= r0.y, `glyph top ${d.y - L.lineH / 2} < cell top ${r0.y}`);
    assert.ok(d.y + L.lineH / 2 <= r0.y + r0.size, `glyph bot ${d.y + L.lineH / 2} > cell bot ${r0.y + r0.size}`);
  }

  drawn.length = 0;
  bingo.wrapText(ctx, '去一座新城市读完十二本书看一次海边日出', r0.cx, r0.cy, maxW, L.lineH, L.maxLines);
  assert.ok(drawn.length >= 3 && drawn.length <= 4);
  for (const d of drawn) {
    assert.ok(measure(d.t) <= maxW, `CJK line "${d.t}" width ${measure(d.t)} > ${maxW}`);
    assert.equal(d.mw, maxW);
  }
});

// ============================================================================
// Property 8: Pooled DOM App, Edit Mode localization, XSS-free DOM, and GA4 tracker
// ============================================================================
test('Integration: pooled DOM app preserves localized edit label, avoids XSS innerHTML, and wires GA4', () => {
  const events = [];
  const listeners = {};
  const makeNode = (tag, id = '') => {
    const cls = new Set();
    const attrs = new Map();
    return {
      tagName: tag, id, value: '', textContent: '', className: '', dataset: {},
      children: [],
      classList: {
        toggle(k, force) { if (force === undefined) { if (cls.has(k)) cls.delete(k); else cls.add(k); } else if (force) cls.add(k); else cls.delete(k); },
        contains(k) { return cls.has(k); }
      },
      hasAttribute: (k) => attrs.has(k),
      getAttribute: (k) => attrs.get(k) || '',
      setAttribute: (k, v) => attrs.set(k, v),
      closest(sel) { return sel === '.bcell' && this.className.includes('bcell') ? this : null; },
      addEventListener(ev, fn) { (listeners[id + ':' + ev] ||= []).push(fn); },
      appendChild(c) { if (c.children && c.isFrag) this.children.push(...c.children); else this.children.push(c); },
      click() {},
      getContext() {
        return {
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() {}, beginPath() {}, roundRect() {}, moveTo() {}, arcTo() {}, closePath() {},
          fill() {}, stroke() {},
          measureText: (s) => ({ width: s.length * 10 }),
          fillText() {}
        };
      },
      toDataURL: () => 'data:image/png;base64,OK'
    };
  };

  const els = {
    bingoGrid: makeNode('DIV', 'bingoGrid'),
    bingoStage: makeNode('DIV', 'bingoStage'),
    cardTitleInput: makeNode('INPUT', 'cardTitleInput'),
    bingoStatus: makeNode('DIV', 'bingoStatus'),
    toastMsg: makeNode('DIV', 'toastMsg'),
    btnEditMode: makeNode('BUTTON', 'btnEditMode'),
    btnShuffle: makeNode('BUTTON', 'btnShuffle'),
    btnDownload: makeNode('BUTTON', 'btnDownload'),
    btnShare: makeNode('BUTTON', 'btnShare')
  };
  els.btnEditMode.textContent = '✏️ 自定义格子';

  const doc = {
    getElementById: (id) => els[id] || null,
    querySelectorAll: () => [],
    createElement: (tag) => makeNode(tag),
    createDocumentFragment: () => ({ isFrag: true, children: [], appendChild(c) { this.children.push(c); } }),
    addEventListener(ev, fn) { (listeners['doc:' + ev] ||= []).push(fn); }
  };
  let promptRet = '<img src=x onerror=alert(1)>';
  const win = {
    location: { search: '?deck=constructor', origin: 'https://example.com', pathname: '/2027-new-year-bingo/zh/' },
    gtag: (cmd, name, params) => events.push({ cmd, name, params }),
    prompt: () => promptRet,
    navigator: { clipboard: { writeText: () => Promise.reject(new Error('denied')) } }
  };

  bingo.bindMatrixGa(win, doc);
  const app = bingo.createBingoApp(doc, win);
  assert.equal(els.bingoGrid.children.length, 25);
  assert.equal(app.getState().deck, 'aesthetic'); // survived ?deck=constructor!

  // Toggle edit mode on -> edit tile 0 with XSS string -> toggle edit mode off -> localized label preserved!
  listeners['btnEditMode:click'][0]();
  assert.equal(els.btnEditMode.textContent, '✅ Done Editing');
  listeners['bingoGrid:click'][0]({ target: els.bingoGrid.children[0] });
  assert.equal(els.bingoGrid.children[0].textContent, '<img src=x onerror=alert(1)>'); // stored safely as textContent
  listeners['btnEditMode:click'][0]();
  assert.equal(els.btnEditMode.textContent, '✏️ 自定义格子'); // localized Chinese label restored!

  // Complete a full row -> 1 BINGO
  for (const idx of [0, 1, 2, 3, 4]) app.toggleCell(idx);
  assert.equal(bingo.countBingos(app.getState().mask), 1);
  assert.match(els.bingoStatus.textContent, /Stamped: 5\/24.*Completed BINGOs: 1/);

  // Download PNG & Copy Share Link (rejected clipboard promise must not crash)
  assert.doesNotThrow(() => app.downloadStoryPng());
  assert.doesNotThrow(() => app.copyShareLink());

  // GA4 matrix cross-click event
  const crossAnchor = makeNode('A');
  crossAnchor.setAttribute('href', 'https://acfun233333-boop.github.io/snowman-smash/');
  crossAnchor.textContent = 'Snowman Smash';
  crossAnchor.closest = (sel) => sel === 'a[href]' ? crossAnchor : null;
  listeners['doc:click'][0]({ target: crossAnchor });
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'matrix_cross_click');
  assert.equal(events[0].params.target_site, 'snowman-smash');
});

// ============================================================================
// Property 9: SEO / i18n / Relative Paths / Adsterra / No Inline Matrix Duplication
// ============================================================================
test('SEO & Static Site Integrity: all HTML pages preserve H1, ads, links, valid paths, and zero inline matrix duplication', () => {
  const mainPages = ['index.html', 'zh/index.html', 'es/index.html', 'pt/index.html'];
  const pseoPages = [
    '2027-predictions-bingo-template.html',
    'aesthetic-2027-vision-board-bingo.html',
    'couples-friends-2027-bingo.html',
    'funny-2027-bingo-ideas.html'
  ];
  const allPages = [...mainPages, ...pseoPages];
  for (const rel of allPages) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `missing ${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    // Static H1 preserved and never Loading...
    const h1 = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
    assert.ok(h1 && h1[1].trim().length > 10 && !/loading/i.test(h1[1]), `bad H1 in ${rel}`);
    // Adsterra slots preserved
    assert.ok(html.includes('bauval.org/21/1bdbbdad6a2acc6546c24332c0c0223d'), `missing top ad in ${rel}`);
    assert.ok(html.includes('bauval.org/22/58e7ec0127e7b1b1457c7a83a70e2176'), `missing 728 ad in ${rel}`);
    // Zero duplicated inline matrix CSS/GA blocks
    assert.equal(html.includes('data-matrix-css="1"'), false, `leftover inline matrix CSS in ${rel}`);
    assert.equal(html.includes('data-matrix-ga="1"'), false, `leftover inline matrix GA in ${rel}`);
    // Relative asset paths resolve to existing files
    const isSubdir = rel.includes('/');
    const expectedCss = isSubdir ? '../style.css' : 'style.css';
    const expectedJs = isSubdir ? '../app.js' : 'app.js';
    assert.ok(html.includes(`href="${expectedCss}"`), `bad stylesheet path in ${rel}`);
    assert.ok(html.includes(`src="${expectedJs}"`), `bad app.js path in ${rel}`);
    assert.ok(fs.existsSync(path.resolve(path.dirname(full), expectedCss)));
    assert.ok(fs.existsSync(path.resolve(path.dirname(full), expectedJs)));
  }

  // Required SEO/verification files preserved
  for (const reqFile of ['about.html', 'privacy.html', 'robots.txt', 'sitemap.xml', 'llms.txt', '.nojekyll', 'google3d7322812dec8cd5.html', 'f4c8a9e2b7d14036958e2a1c6f3b0d94.txt']) {
    assert.ok(fs.existsSync(path.join(ROOT, reqFile)), `missing required SEO file ${reqFile}`);
  }

  // No innerHTML in app.js (DOM XSS prevention by construction)
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.equal(appSrc.includes('innerHTML'), false, 'app.js must never assign innerHTML');
});
