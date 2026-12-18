(function () {
  const DECKS = {
    aesthetic: {
      title: "MY 2027 BINGO CARD ✨",
      tiles: [
        "Visit a new city", "Read 12 books", "Morning walk streak", "Cook 10 new recipes",
        "Zero impulse buys month", "Journal 30 days", "Learn a new skill", "Watch sunrise outdoors",
        "Declutter entire room", "Drink 2L water daily", "Solo coffee date", "Host dinner night",
        "Digital detox weekend", "Make a new friend", "Take film photos", "Start a creative hobby",
        "Sleep 8 hours x 14d", "Try a new sport", "Save emergency fund", "Go to a live concert",
        "Fix my posture", "Handwrite a letter", "Visit an art museum", "Grow a houseplant",
        "Complete a 30d challenge", "Bake sourdough or cake", "Upgrade daily wardrobe", "Stargaze away from city"
      ]
    },
    funny: {
      title: "CHAOTIC 2027 BINGO 😂",
      tiles: [
        "Accidental 3am snack", "Start hobby & quit in 4d", "Delete & redownload app", "Say 'next week' 12 times",
        "Survive awkward small talk", "Actually reply to text", "Viral meme nobody gets", "Drink iced coffee in winter",
        "Buy notebook never used", "Forget why I walked in", "Overthink a 1-word text", "Plan trip never booked",
        "Touch grass voluntarily", "Fix sleep for 48 hours", "Eat cereal for dinner", "Cancel plans & feel joy",
        "Screen time jumps 20%", "New hyperfixation unlocked", "Pretend to like matcha", "Go to bed before 11pm",
        "Lose sunglasses again", "Order takeout 'as a treat'", "Actually fold laundry", "Make dramatic haircut choice",
        "Use a coupon proudly", "Read terms? Never.", "Survive family group chat", "Become a 'morning person'"
      ]
    },
    money: {
      title: "2027 FITNESS & MONEY 💪",
      tiles: [
        "Hit savings milestone", "Zero debt payment", "Launch side project", "Earn first online $100",
        "Workout 3x/week x 8w", "Run a 5K nonstop", "Track every expense 30d", "Invest monthly auto-pilot",
        "No delivery food 14d", "Cook meal prep x 10", "Hit protein goal 21d", "10,000 steps x 30 days",
        "Negotiate raise or rate", "Cancel unused subs", "Build 3-month runway", "Learn AI automation",
        "Finish online course", "Cut sugar for 14 days", "Do 50 pushups in a day", "Sell 5 unused items",
        "Read 3 finance books", "No-spend weekend x 4", "Upgrade resume / site", "Stretch 10m daily",
        "Max retirement match", "Bike or walk errands", "Hit new PR at gym", "Automate all bills"
      ]
    },
    career: {
      title: "2027 CAREER & STUDY 📚",
      tiles: [
        "Ship a real project", "Pass major exam/cert", "Build public portfolio", "Speak at meetup/class",
        "Master a new AI tool", "Write 10 posts/articles", "Land interview or raise", "Cold email a mentor",
        "Organize Notion/notes", "Zero missed deadlines", "Learn basic coding/SQL", "Practice 2nd language",
        "Join a builder community", "Publish on GitHub/web", "Inbox zero achieved", "Automate boring task",
        "Read 5 industry books", "Give a strong demo", "Find accountability buddy", "Deep work 2h daily",
        "Take zero-guilt PTO", "Fix LinkedIn profile", "Lead a team project", "Get glowing feedback",
        "Build a tiny web app", "Finish backlog course", "Share learnings publicly", "Upgrade desk setup"
      ]
    },
    couples: {
      title: "2027 COUPLES & FRIENDS ❤️",
      tiles: [
        "Weekend road trip", "Cook a 3-course meal", "Board game marathon", "Go to a music festival",
        "Picnic in the park", "Try a new cuisine", "Movie trilogy night", "Stargazing drive",
        "Take a photo booth strip", "Visit a theme park", "Volunteer together", "Matching outfits day",
        "Bake cookies from scratch", "Beach sunset trip", "Escape room victory", "Bowling or mini golf",
        "Host game night", "DIY craft afternoon", "Explore a hidden cafe", "Sunrise hike together",
        "Zero phones dinner", "Plan surprise date", "Thrift store challenge", "Karaoke night out",
        "Watch fireworks live", "Book club for two", "Farmers market haul", "Create 2027 photo album"
      ]
    }
  };

  const THEMES = {
    midnight: { bg1: '#13182a', bg2: '#1d2642', border: '#f5c85c', cellBg: '#1d253d', cellStroke: '#3b4a70', stampBg: '#1c4f44', stampStroke: '#34d399', text: '#f8fafc', freeBg: '#f5c85c', freeText: '#131622' },
    cream:    { bg1: '#fbf7ef', bg2: '#f3e8d2', border: '#b45309', cellBg: '#fffdf8', cellStroke: '#c9a679', stampBg: '#d1fae5', stampStroke: '#059669', text: '#271b10', freeBg: '#d97706', freeText: '#ffffff' },
    sage:     { bg1: '#10251f', bg2: '#183b31', border: '#6ee7b7', cellBg: '#17372d', cellStroke: '#366b5b', stampBg: '#065f46', stampStroke: '#6ee7b7', text: '#ecfdf5', freeBg: '#6ee7b7', freeText: '#082019' },
    rose:     { bg1: '#2d1425', bg2: '#471d38', border: '#f9a8d4', cellBg: '#3c1b30', cellStroke: '#73385d', stampBg: '#701a49', stampStroke: '#f472b6', text: '#fdf2f8', freeBg: '#f9a8d4', freeText: '#2d1425' }
  };

  const gridEl = document.getElementById('bingoGrid');
  const stageEl = document.getElementById('bingoStage');
  const titleInput = document.getElementById('cardTitleInput');
  const statusEl = document.getElementById('bingoStatus');
  const toastEl = document.getElementById('toastMsg');
  const btnEdit = document.getElementById('btnEditMode');

  let currentDeck = 'aesthetic';
  let currentTheme = 'midnight';
  let editMode = false;
  let cells = [];
  let stamped = new Set([12]);

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function loadDeck(deckKey) {
    currentDeck = DECKS[deckKey] ? deckKey : 'aesthetic';
    const d = DECKS[currentDeck];
    titleInput.value = d.title;
    const picked = shuffle(d.tiles).slice(0, 24);
    cells = picked.slice(0, 12).concat(['2027 FREE ⭐'], picked.slice(12));
    stamped = new Set([12]);
    syncDeckPills();
    render();
  }

  function syncDeckPills() {
    document.querySelectorAll('[data-deck]').forEach(b => {
      b.classList.toggle('active', b.dataset.deck === currentDeck);
    });
  }

  function countBingos() {
    const lines = [
      [0,1,2,3,4],[5,6,7,8,9],[10,11,12,13,14],[15,16,17,18,19],[20,21,22,23,24],
      [0,5,10,15,20],[1,6,11,16,21],[2,7,12,17,22],[3,8,13,18,23],[4,9,14,19,24],
      [0,6,12,18,24],[4,8,12,16,20]
    ];
    return lines.filter(line => line.every(i => stamped.has(i))).length;
  }

  function render() {
    gridEl.innerHTML = '';
    cells.forEach((txt, i) => {
      const div = document.createElement('div');
      div.className = 'bcell' + (i === 12 ? ' free' : '') + (stamped.has(i) && i !== 12 ? ' stamped' : '');
      div.textContent = txt;
      div.addEventListener('click', () => {
        if (editMode) {
          const next = window.prompt('Edit this 2027 Bingo tile:', cells[i]);
          if (next !== null && next.trim()) {
            cells[i] = next.trim().slice(0, 48);
            render();
          }
        } else if (i !== 12) {
          if (stamped.has(i)) stamped.delete(i); else stamped.add(i);
          render();
        }
      });
      gridEl.appendChild(div);
    });
    const bCount = countBingos();
    const done = stamped.size - 1;
    statusEl.textContent = editMode
      ? '✏️ Edit Mode ON — click any square to write your own custom 2027 goal'
      : `Stamped: ${done}/24  •  Completed BINGOs: ${bCount} ${bCount > 0 ? '🎉' : ''}`;
  }

  function setTheme(t) {
    currentTheme = THEMES[t] ? t : 'midnight';
    stageEl.className = 'bingo-stage theme-' + currentTheme;
    document.querySelectorAll('[data-theme]').forEach(s => s.classList.toggle('active', s.dataset.theme === currentTheme));
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    words.forEach(w => {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    const totalH = lines.length * lineH;
    let cy = y - totalH / 2 + lineH / 2;
    lines.slice(0, 4).forEach(ln => { ctx.fillText(ln, x, cy); cy += lineH; });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function downloadStoryPng() {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1920;
    const ctx = c.getContext('2d');
    const th = THEMES[currentTheme];
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, th.bg1);
    grad.addColorStop(1, th.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    roundRect(ctx, 44, 150, 992, 1620, 42);
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = th.border;
    ctx.font = '800 58px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((titleInput.value || 'MY 2027 BINGO CARD').slice(0, 26), 540, 270);

    ctx.fillStyle = th.text;
    ctx.globalAlpha = 0.78;
    ctx.font = '600 30px "Segoe UI", sans-serif';
    ctx.fillText('Tap to make yours • 2027 New Year Resolution Bingo', 540, 345);
    ctx.globalAlpha = 1;

    const padX = 80, startY = 430, gap = 16, size = Math.floor((1080 - padX * 2 - gap * 4) / 5);
    for (let i = 0; i < 25; i++) {
      const r = Math.floor(i / 5), col = i % 5;
      const x = padX + col * (size + gap);
      const y = startY + r * (size + gap);
      const isFree = i === 12;
      const isHit = stamped.has(i) && !isFree;
      roundRect(ctx, x, y, size, size, 20);
      ctx.fillStyle = isFree ? th.freeBg : (isHit ? th.stampBg : th.cellBg);
      ctx.fill();
      ctx.strokeStyle = isFree ? th.freeBg : (isHit ? th.stampStroke : th.cellStroke);
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = isFree ? th.freeText : th.text;
      ctx.font = isFree ? '900 28px "Segoe UI", sans-serif' : '700 23px "Segoe UI", sans-serif';
      wrapText(ctx, cells[i], x + size / 2, y + size / 2, size - 22, 28);
      if (isHit) {
        ctx.fillStyle = th.stampStroke;
        ctx.font = '900 28px "Segoe UI", sans-serif';
        ctx.fillText('✓', x + size - 24, y + 26);
      }
    }

    ctx.fillStyle = th.border;
    ctx.font = '700 28px "Segoe UI", sans-serif';
    ctx.fillText('acfun233333-boop.github.io/2027-new-year-bingo', 540, 1660);

    const a = document.createElement('a');
    a.download = '2027-bingo-story.png';
    a.href = c.toDataURL('image/png');
    a.click();
    showToast('✅ Downloaded 1080×1920 IG/TikTok Story PNG!');
  }

  function copyShareLink() {
    try {
      const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ t: titleInput.value, th: currentTheme, c: cells, s: Array.from(stamped) }))));
      const url = window.location.origin + window.location.pathname + '?card=' + encodeURIComponent(payload);
      if (navigator.clipboard) navigator.clipboard.writeText(url);
      showToast('🔗 Copied shareable 2027 Bingo link! Send to friends to compare cards.');
    } catch (e) {
      showToast('🔗 Link ready in address bar!');
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    setTimeout(() => { if (toastEl.textContent === msg) toastEl.textContent = ''; }, 4000);
  }

  document.querySelectorAll('[data-deck]').forEach(b => b.addEventListener('click', () => loadDeck(b.dataset.deck)));
  document.querySelectorAll('[data-theme]').forEach(s => s.addEventListener('click', () => setTheme(s.dataset.theme)));
  document.getElementById('btnShuffle').addEventListener('click', () => loadDeck(currentDeck));
  document.getElementById('btnDownload').addEventListener('click', downloadStoryPng);
  document.getElementById('btnShare').addEventListener('click', copyShareLink);
  btnEdit.addEventListener('click', () => {
    editMode = !editMode;
    btnEdit.classList.toggle('edit-on', editMode);
    btnEdit.textContent = editMode ? '✅ Done Editing' : '✏️ Edit Any Tile';
    render();
  });

  const params = new URLSearchParams(window.location.search);
  const rawCard = params.get('card');
  const qDeck = params.get('deck');
  let restored = false;
  if (rawCard) {
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(rawCard))));
      if (Array.isArray(data.c) && data.c.length === 25) {
        cells = data.c;
        titleInput.value = data.t || 'MY 2027 BINGO CARD ✨';
        stamped = new Set(Array.isArray(data.s) ? data.s : [12]);
        setTheme(data.th || 'midnight');
        render();
        restored = true;
      }
    } catch (e) {}
  }
  if (!restored) {
    setTheme('midnight');
    loadDeck(qDeck || 'aesthetic');
  }
})();
