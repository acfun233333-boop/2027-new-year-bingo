(function (root) {
  'use strict';

  const GRID_SIZE = 5, CELL_COUNT = 25, FREE_INDEX = 12, FREE_BIT = 1 << 12;
  const FULL_MASK = (1 << CELL_COUNT) - 1, NON_FREE_MASK = FULL_MASK ^ FREE_BIT;
  const FREE_LABEL = '2027 FREE ⭐', DEFAULT_TITLE = 'MY 2027 BINGO CARD ✨';
  const MAX_TILE_CHARS = 48, MAX_TITLE_CHARS = 26, MAX_CARD_PARAM_LEN = 8192;
  const POP5 = Uint8Array.from([0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4,1,2,2,3,2,3,3,4,2,3,3,4,3,4,4,5]);
  const BINGO_MASKS = Uint32Array.of(
    0x000001F, 0x00003E0, 0x0007C00, 0x00F8000, 0x1F00000,
    0x0108421, 0x0210842, 0x0421084, 0x0842108, 0x1084210, 0x1041041, 0x0111110
  );
  const STORY_LAYOUT = Object.freeze({
    width: 1080, height: 1920, frameX: 44, frameY: 150, frameW: 992, frameH: 1620,
    frameR: 42, frameStroke: 6, titleY: 270, titleMaxW: 920, subtitleY: 345,
    footerY: 1660, padX: 80, startY: 430, gap: 16, cellSize: 171, cellPadX: 11, lineH: 28, maxLines: 4
  });

  const makeDeck = (title, raw) => Object.freeze({ title, tiles: Object.freeze(raw.split('|')) });
  const DECKS = Object.freeze(Object.assign(Object.create(null), {
    aesthetic: makeDeck(DEFAULT_TITLE,
      'Visit a new city|Read 12 books|Morning walk streak|Cook 10 new recipes|Zero impulse buys month|Journal 30 days|Learn a new skill|' +
      'Watch sunrise outdoors|Declutter entire room|Drink 2L water daily|Solo coffee date|Host dinner night|Digital detox weekend|Make a new friend|' +
      'Take film photos|Start a creative hobby|Sleep 8 hours x 14d|Try a new sport|Save emergency fund|Go to a live concert|Fix my posture|' +
      'Handwrite a letter|Visit an art museum|Grow a houseplant|Complete a 30d challenge|Bake sourdough or cake|Upgrade daily wardrobe|Stargaze away from city'),
    funny: makeDeck('CHAOTIC 2027 BINGO 😂',
      "Accidental 3am snack|Start hobby & quit in 4d|Delete & redownload app|Say 'next week' 12 times|Survive awkward small talk|Actually reply to text|Viral meme nobody gets|" +
      "Drink iced coffee in winter|Buy notebook never used|Forget why I walked in|Overthink a 1-word text|Plan trip never booked|Touch grass voluntarily|Fix sleep for 48 hours|" +
      "Eat cereal for dinner|Cancel plans & feel joy|Screen time jumps 20%|New hyperfixation unlocked|Pretend to like matcha|Go to bed before 11pm|Lose sunglasses again|" +
      "Order takeout 'as a treat'|Actually fold laundry|Make dramatic haircut choice|Use a coupon proudly|Read terms? Never.|Survive family group chat|Become a 'morning person'"),
    money: makeDeck('2027 FITNESS & MONEY 💪',
      'Hit savings milestone|Zero debt payment|Launch side project|Earn first online $100|Workout 3x/week x 8w|Run a 5K nonstop|Track every expense 30d|' +
      'Invest monthly auto-pilot|No delivery food 14d|Cook meal prep x 10|Hit protein goal 21d|10,000 steps x 30 days|Negotiate raise or rate|Cancel unused subs|' +
      'Build 3-month runway|Learn AI automation|Finish online course|Cut sugar for 14 days|Do 50 pushups in a day|Sell 5 unused items|Read 3 finance books|' +
      'No-spend weekend x 4|Upgrade resume / site|Stretch 10m daily|Max retirement match|Bike or walk errands|Hit new PR at gym|Automate all bills'),
    career: makeDeck('2027 CAREER & STUDY 📚',
      'Ship a real project|Pass major exam/cert|Build public portfolio|Speak at meetup/class|Master a new AI tool|Write 10 posts/articles|Land interview or raise|' +
      'Cold email a mentor|Organize Notion/notes|Zero missed deadlines|Learn basic coding/SQL|Practice 2nd language|Join a builder community|Publish on GitHub/web|' +
      'Inbox zero achieved|Automate boring task|Read 5 industry books|Give a strong demo|Find accountability buddy|Deep work 2h daily|Take zero-guilt PTO|' +
      'Fix LinkedIn profile|Lead a team project|Get glowing feedback|Build a tiny web app|Finish backlog course|Share learnings publicly|Upgrade desk setup'),
    couples: makeDeck('2027 COUPLES & FRIENDS ❤️',
      'Weekend road trip|Cook a 3-course meal|Board game marathon|Go to a music festival|Picnic in the park|Try a new cuisine|Movie trilogy night|' +
      'Stargazing drive|Take a photo booth strip|Visit a theme park|Volunteer together|Matching outfits day|Bake cookies from scratch|Beach sunset trip|' +
      'Escape room victory|Bowling or mini golf|Host game night|DIY craft afternoon|Explore a hidden cafe|Sunrise hike together|Zero phones dinner|' +
      'Plan surprise date|Thrift store challenge|Karaoke night out|Watch fireworks live|Book club for two|Farmers market haul|Create 2027 photo album')
  }));

  const THEMES = Object.freeze(Object.assign(Object.create(null), {
    midnight: { bg1: '#13182a', bg2: '#1d2642', border: '#f5c85c', cellBg: '#1d253d', cellStroke: '#3b4a70', stampBg: '#1c4f44', stampStroke: '#34d399', text: '#f8fafc', freeBg: '#f5c85c', freeText: '#131622' },
    cream:    { bg1: '#fbf7ef', bg2: '#f3e8d2', border: '#b45309', cellBg: '#fffdf8', cellStroke: '#c9a679', stampBg: '#d1fae5', stampStroke: '#059669', text: '#271b10', freeBg: '#d97706', freeText: '#ffffff' },
    sage:     { bg1: '#10251f', bg2: '#183b31', border: '#6ee7b7', cellBg: '#17372d', cellStroke: '#366b5b', stampBg: '#065f46', stampStroke: '#6ee7b7', text: '#ecfdf5', freeBg: '#6ee7b7', freeText: '#082019' },
    rose:     { bg1: '#2d1425', bg2: '#471d38', border: '#f9a8d4', cellBg: '#3c1b30', cellStroke: '#73385d', stampBg: '#701a49', stampStroke: '#f472b6', text: '#fdf2f8', freeBg: '#f9a8d4', freeText: '#2d1425' }
  }));

  const hasOwn = (obj, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(obj, k);
  const resolveDeckKey = (k) => (hasOwn(DECKS, k) ? k : 'aesthetic');
  const resolveThemeKey = (k) => (hasOwn(THEMES, k) ? k : 'midnight');

  const CTRL_WS_RE = /[\u0000-\u001F\u007F\s]+/g, DIRTY_WS_RE = /[\u0000-\u001F\u007F\r\n\t]| {2,}/;
  const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
  const B64_VALID_RE = /^[A-Za-z0-9+/]+={0,2}$/;
  const UTF8_ENC = new TextEncoder(), UTF8_DEC = new TextDecoder();
  const SHUFFLE_SCRATCH = new Uint8Array(64);

  function sanitizeText(val, maxChars, fallback) {
    const cleanOne = (raw) => {
      if (typeof raw !== 'string') return '';
      const well = typeof raw.toWellFormed === 'function' ? raw.toWellFormed() : raw.replace(LONE_SURROGATE_RE, '\uFFFD');
      let s = DIRTY_WS_RE.test(well) ? well.replace(CTRL_WS_RE, ' ').trim() : well.trim();
      if (maxChars > 0 && s.length > maxChars) s = Array.from(s).slice(0, maxChars).join('').trim();
      return s;
    };
    return cleanOne(val) || cleanOne(fallback);
  }
  const sanitizeCells = (raw) => Array.from({ length: CELL_COUNT }, (_, i) =>
    sanitizeText(raw[i], MAX_TILE_CHARS, i === FREE_INDEX ? FREE_LABEL : '2027 Goal')
  );

  // Branchless O(1) SWAR bingo line counter and 25-bit popcount
  function countBingos(mask) {
    const m = mask & FULL_MASK;
    const r = m & (m >>> 1) & (m >>> 2) & (m >>> 3) & (m >>> 4);
    const rowBits = (r & 1) | ((r >>> 4) & 2) | ((r >>> 8) & 4) | ((r >>> 12) & 8) | ((r >>> 16) & 16);
    const colBits = m & (m >>> 5) & (m >>> 10) & (m >>> 15) & (m >>> 20) & 31;
    return POP5[rowBits] + POP5[colBits] + (((m & 0x1041041) === 0x1041041) ? 1 : 0) + (((m & 0x0111110) === 0x0111110) ? 1 : 0);
  }
  function popcount25(mask) {
    let v = mask & FULL_MASK;
    v -= (v >>> 1) & 0x55555555;
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    return (((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24;
  }
  const countStampedNonFree = (mask) => popcount25(mask & NON_FREE_MASK);
  function normalizeStampMask(input) {
    if (typeof input === 'number') return Number.isInteger(input) && input >= 0 && input <= FULL_MASK ? (input | FREE_BIT) : FREE_BIT;
    let mask = FREE_BIT;
    if (Array.isArray(input) || input instanceof Set) {
      for (const idx of input) if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < CELL_COUNT) mask |= (1 << idx);
    }
    return mask;
  }
  function toggleStamp(mask, idx) {
    const norm = ((mask | 0) & FULL_MASK) | FREE_BIT;
    return (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < CELL_COUNT && idx !== FREE_INDEX) ? (norm ^ (1 << idx)) : norm;
  }
  function maskToIndices(mask) {
    const m = (mask & FULL_MASK) | FREE_BIT, out = [];
    for (let i = 0; i < CELL_COUNT; i++) if ((m >>> i) & 1) out.push(i);
    return out;
  }

  function generateCard(deckKey, rng) {
    const tiles = DECKS[resolveDeckKey(deckKey)].tiles, n = tiles.length;
    const rand = typeof rng === 'function' ? rng : Math.random;
    const idx = n <= SHUFFLE_SCRATCH.length ? SHUFFLE_SCRATCH : new Uint8Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    const out = new Array(CELL_COUNT);
    out[FREE_INDEX] = FREE_LABEL;
    for (let k = 0; k < CELL_COUNT - 1; k++) {
      let r = rand();
      if (!(r >= 0 && r < 1)) r = 0;
      const j = k + Math.floor(r * (n - k)), picked = idx[j];
      idx[j] = idx[k];
      out[k < FREE_INDEX ? k : k + 1] = tiles[picked];
    }
    return out;
  }

  function encodeCard(state) {
    const s = state && typeof state === 'object' ? state : {};
    const cells = sanitizeCells(Array.isArray(s.cells) && s.cells.length === CELL_COUNT ? s.cells : generateCard('aesthetic'));
    const bytes = UTF8_ENC.encode(JSON.stringify({
      t: sanitizeText(s.title, MAX_TITLE_CHARS, DEFAULT_TITLE),
      th: resolveThemeKey(s.theme),
      c: cells,
      s: maskToIndices(normalizeStampMask(s.mask !== undefined ? s.mask : s.stamped))
    }));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeCard(raw) {
    if (typeof raw !== 'string' || !raw || raw.length > MAX_CARD_PARAM_LEN) return null;
    try {
      let b64 = raw.replace(/ /g, '+').replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
      const rem = b64.length & 3;
      if (rem === 1) return null;
      if (rem) b64 += '='.repeat(4 - rem);
      if (!B64_VALID_RE.test(b64)) return null;
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const data = JSON.parse(UTF8_DEC.decode(bytes));
      if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.c) || data.c.length !== CELL_COUNT) return null;
      return {
        title: sanitizeText(data.t, MAX_TITLE_CHARS, DEFAULT_TITLE),
        theme: resolveThemeKey(data.th),
        cells: sanitizeCells(data.c),
        mask: Array.isArray(data.s) ? normalizeStampMask(data.s) : FREE_BIT
      };
    } catch (_) { return null; }
  }

  function getCellRect(i) {
    const size = STORY_LAYOUT.cellSize;
    const x = STORY_LAYOUT.padX + (i % GRID_SIZE) * (size + STORY_LAYOUT.gap);
    const y = STORY_LAYOUT.startY + Math.floor(i / GRID_SIZE) * (size + STORY_LAYOUT.gap);
    return { x, y, size, cx: x + size / 2, cy: y + size / 2 };
  }

  function computeWrappedLines(measure, text, maxW, maxLines) {
    const limit = maxLines > 0 ? maxLines : STORY_LAYOUT.maxLines;
    const clean = sanitizeText(text, 0, '');
    if (!clean || !(maxW > 0)) return [];
    if (measure(clean) <= maxW) return [clean];
    const words = clean.split(' '), lines = [];
    let cur = '';
    for (let i = 0; i < words.length && lines.length < limit; i++) {
      const w = words[i];
      if (cur && measure(cur + ' ' + w) <= maxW) { cur += ' ' + w; continue; }
      if (cur) { lines.push(cur); cur = ''; if (lines.length >= limit) break; }
      if (measure(w) <= maxW) { cur = w; continue; }
      for (const ch of Array.from(w)) {
        if (!cur || measure(cur + ch) <= maxW) { cur += ch; }
        else { lines.push(cur); cur = ch; if (lines.length >= limit) { cur = ''; break; } }
      }
    }
    if (cur && lines.length < limit) lines.push(cur);
    return lines;
  }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines, cache) {
    const limit = maxLines > 0 ? maxLines : STORY_LAYOUT.maxLines;
    let lines;
    if (cache && typeof text === 'string') {
      let entry = cache.get(ctx.font);
      if (!entry) { entry = { std: new Map(), other: new Map() }; cache.set(ctx.font, entry); }
      const isStd = maxW === 149 && limit === 4;
      const bucket = isStd ? entry.std : entry.other;
      const key = isStd ? text : `${maxW}|${limit}|${text}`;
      lines = bucket.get(key);
      if (!lines) {
        lines = computeWrappedLines((s) => ctx.measureText(s).width, text, maxW, limit);
        if (bucket.size < 512) bucket.set(key, lines);
      }
    } else {
      lines = computeWrappedLines((s) => ctx.measureText(s).width, text, maxW, limit);
    }
    let cy = y - (lines.length * lineH) / 2 + lineH / 2;
    for (let i = 0; i < lines.length; i++, cy += lineH) ctx.fillText(lines[i], x, cy, maxW);
    return lines;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bindMatrixGa(win, doc) {
    if (!win || !doc || win.__matrixGaBound) return;
    win.__matrixGaBound = true;
    const slug = ((win.location && win.location.pathname || '').split('/').filter(Boolean)[0]) || 'root';
    let lastTs = 0;
    const send = (name, params) => { try { if (typeof win.gtag === 'function') win.gtag('event', name, Object.assign({ site_slug: slug }, params)); } catch (_) {} };
    const sendTool = (label) => { const now = Date.now(); if (now - lastTs > 4000) { lastTs = now; send('tool_use', { action_label: label }); } };
    doc.addEventListener('click', (e) => {
      const a = e.target?.closest?.('a[href]');
      if (a) {
        const href = a.getAttribute('href') || '';
        if (a.hasAttribute('data-matrix-link') || (href.includes('acfun233333-boop.github.io/') && !href.includes('/' + slug + '/'))) {
          const m = href.match(/github\.io\/([^\/?#]+)/);
          send('matrix_cross_click', { target_site: m ? m[1] : href, link_text: (a.textContent || '').trim().slice(0, 60) });
        }
        return;
      }
      const btn = e.target?.closest?.('button, [role="button"]');
      if (!btn) return;
      const raw = (btn.id || btn.textContent || '').trim().slice(0, 60);
      if (/download|share|copy|png|export|certificate|challenge|导出|下载|分享|复制|证书/.test(((btn.id || '') + ' ' + (btn.textContent || '')).toLowerCase())) {
        send('share_or_download', { action_label: raw });
      } else { sendTool(raw); }
    }, { passive: true });
    doc.addEventListener('change', (e) => {
      const el = e.target;
      if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) sendTool((el.id || el.name || el.tagName).slice(0, 60));
    }, { passive: true });
  }

  function createBingoApp(doc, win) {
    const $ = (id) => doc.getElementById(id);
    const gridEl = $('bingoGrid');
    if (!gridEl) return null;
    const stageEl = $('bingoStage'), titleInput = $('cardTitleInput'), statusEl = $('bingoStatus');
    const toastEl = $('toastMsg'), btnEdit = $('btnEditMode');
    const deckBtns = Array.from(doc.querySelectorAll('[data-deck]'));
    const themeBtns = Array.from(doc.querySelectorAll('[data-theme]'));
    const defaultEditLabel = (btnEdit && btnEdit.textContent) || '✏️ Edit Any Tile';

    let currentDeck = 'aesthetic', currentTheme = 'midnight', editMode = false, toastTimer = null;
    let cells = new Array(CELL_COUNT), mask = FREE_BIT, renderedMask = -1;
    const cellEls = new Array(CELL_COUNT), renderedText = new Array(CELL_COUNT), wrapCache = new Map();

    const frag = doc.createDocumentFragment();
    for (let i = 0; i < CELL_COUNT; i++) {
      const div = doc.createElement('div');
      div.className = i === FREE_INDEX ? 'bcell free' : 'bcell';
      div.dataset.i = String(i);
      cellEls[i] = div;
      frag.appendChild(div);
    }
    gridEl.textContent = '';
    gridEl.appendChild(frag);

    const updateStatus = () => {
      const b = countBingos(mask);
      statusEl.textContent = editMode
        ? '✏️ Edit Mode ON — click any square to write your own custom 2027 goal'
        : `Stamped: ${countStampedNonFree(mask)}/24  •  Completed BINGOs: ${b} ${b > 0 ? '🎉' : ''}`;
    };
    const patchCell = (i) => {
      if (renderedText[i] !== cells[i]) { renderedText[i] = cells[i]; cellEls[i].textContent = cells[i]; }
      if (i !== FREE_INDEX) {
        const bit = 1 << i, on = (mask & bit) !== 0;
        if (renderedMask === -1 || ((renderedMask & bit) !== 0) !== on) cellEls[i].classList.toggle('stamped', on);
      }
    };
    const render = () => { for (let i = 0; i < CELL_COUNT; i++) patchCell(i); renderedMask = mask; updateStatus(); };
    const commitStamp = (i) => { mask = toggleStamp(mask, i); patchCell(i); renderedMask = mask; updateStatus(); };
    const setTheme = (t) => {
      currentTheme = resolveThemeKey(t);
      stageEl.className = 'bingo-stage theme-' + currentTheme;
      for (const s of themeBtns) s.classList.toggle('active', s.dataset.theme === currentTheme);
    };
    const loadDeck = (deckKey) => {
      currentDeck = resolveDeckKey(deckKey);
      titleInput.value = DECKS[currentDeck].title;
      cells = generateCard(currentDeck);
      mask = FREE_BIT;
      for (const b of deckBtns) b.classList.toggle('active', b.dataset.deck === currentDeck);
      render();
    };
    const showToast = (msg) => {
      toastEl.textContent = msg;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.textContent = ''; toastTimer = null; }, 4000);
      if (toastTimer && typeof toastTimer.unref === 'function') toastTimer.unref();
    };

    function downloadStoryPng() {
      const L = STORY_LAYOUT, c = doc.createElement('canvas');
      c.width = L.width; c.height = L.height;
      const ctx = c.getContext('2d'), th = THEMES[resolveThemeKey(currentTheme)];
      const font = (w, sz) => `${w} ${sz}px "Segoe UI", sans-serif`;
      const drawText = (txt, y, col, w, sz) => { ctx.fillStyle = col; ctx.font = font(w, sz); ctx.fillText(txt, L.width / 2, y, L.titleMaxW); };
      const grad = ctx.createLinearGradient(0, 0, L.width, L.height);
      grad.addColorStop(0, th.bg1); grad.addColorStop(1, th.bg2);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, L.width, L.height);

      drawRoundRect(ctx, L.frameX, L.frameY, L.frameW, L.frameH, L.frameR);
      ctx.strokeStyle = th.border; ctx.lineWidth = L.frameStroke; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      drawText(sanitizeText(titleInput.value, MAX_TITLE_CHARS, 'MY 2027 BINGO CARD'), L.titleY, th.border, 800, 58);
      ctx.globalAlpha = 0.78;
      drawText('Tap to make yours • 2027 New Year Resolution Bingo', L.subtitleY, th.text, 600, 30);
      ctx.globalAlpha = 1;

      const maxTextW = L.cellSize - L.cellPadX * 2;
      for (let i = 0; i < CELL_COUNT; i++) {
        const rect = getCellRect(i), isFree = i === FREE_INDEX, isHit = !isFree && ((mask >>> i) & 1) === 1;
        drawRoundRect(ctx, rect.x, rect.y, rect.size, rect.size, 20);
        ctx.fillStyle = isFree ? th.freeBg : (isHit ? th.stampBg : th.cellBg); ctx.fill();
        ctx.strokeStyle = isFree ? th.freeBg : (isHit ? th.stampStroke : th.cellStroke); ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = isFree ? th.freeText : th.text; ctx.font = font(isFree ? 900 : 700, isFree ? 28 : 23);
        wrapText(ctx, cells[i], rect.cx, rect.cy, maxTextW, L.lineH, L.maxLines, wrapCache);
        if (isHit) { ctx.fillStyle = th.stampStroke; ctx.font = font(900, 28); ctx.fillText('✓', rect.x + rect.size - 24, rect.y + 26); }
      }

      drawText('acfun233333-boop.github.io/2027-new-year-bingo', L.footerY, th.border, 700, 28);
      const a = doc.createElement('a');
      a.download = '2027-bingo-story.png'; a.href = c.toDataURL('image/png'); a.click();
      showToast('✅ Downloaded 1080×1920 IG/TikTok Story PNG!');
    }

    function copyShareLink() {
      try {
        const url = win.location.origin + win.location.pathname + '?card=' + encodeCard({ title: titleInput.value, theme: currentTheme, cells, mask });
        if (win.navigator?.clipboard?.writeText) Promise.resolve(win.navigator.clipboard.writeText(url)).catch(() => {});
        showToast('🔗 Copied shareable 2027 Bingo link! Send to friends to compare cards.');
      } catch (_) { showToast('🔗 Link ready in address bar!'); }
    }

    gridEl.addEventListener('click', (e) => {
      const cell = e.target?.closest?.('.bcell');
      if (!cell) return;
      const i = Number(cell.dataset.i);
      if (!Number.isInteger(i) || i < 0 || i >= CELL_COUNT) return;
      if (editMode) {
        const clean = sanitizeText(win.prompt('Edit this 2027 Bingo tile:', cells[i]), MAX_TILE_CHARS, '');
        if (clean) { cells[i] = clean; patchCell(i); }
      } else if (i !== FREE_INDEX) { commitStamp(i); }
    });

    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
    for (const b of deckBtns) b.addEventListener('click', () => loadDeck(b.dataset.deck));
    for (const s of themeBtns) s.addEventListener('click', () => setTheme(s.dataset.theme));
    on('btnShuffle', () => loadDeck(currentDeck));
    on('btnDownload', downloadStoryPng);
    on('btnShare', copyShareLink);
    on('btnEditMode', () => {
      editMode = !editMode;
      btnEdit.classList.toggle('edit-on', editMode);
      btnEdit.textContent = editMode ? '✅ Done Editing' : defaultEditLabel;
      updateStatus();
    });

    const params = new URLSearchParams((win.location && win.location.search) || '');
    const restored = decodeCard(params.get('card'));
    if (restored) { cells = restored.cells; titleInput.value = restored.title; mask = restored.mask; setTheme(restored.theme); render(); }
    else { setTheme('midnight'); loadDeck(params.get('deck') || 'aesthetic'); }

    return {
      getState: () => ({ deck: currentDeck, theme: currentTheme, cells: cells.slice(), mask, editMode }),
      toggleCell: commitStamp, loadDeck, setTheme, downloadStoryPng, copyShareLink
    };
  }

  const api = {
    GRID_SIZE, CELL_COUNT, FREE_INDEX, FREE_BIT, FULL_MASK, NON_FREE_MASK,
    FREE_LABEL, DEFAULT_TITLE, MAX_TILE_CHARS, MAX_TITLE_CHARS, MAX_CARD_PARAM_LEN,
    BINGO_MASKS, STORY_LAYOUT, DECKS, THEMES, resolveDeckKey, resolveThemeKey, sanitizeText,
    countBingos, popcount25, countStampedNonFree, normalizeStampMask, toggleStamp, maskToIndices,
    generateCard, encodeCard, decodeCard, getCellRect, computeWrappedLines, wrapText, bindMatrixGa, createBingoApp
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (root) root.Bingo2027 = api;
  if (typeof document !== 'undefined' && typeof window !== 'undefined') { bindMatrixGa(window, document); createBingoApp(document, window); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
