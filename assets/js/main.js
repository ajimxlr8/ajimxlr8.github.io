(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  /* ---------- navigation ---------- */
  const nav = $('#nav'), toggle = $('#navToggle');
  const setMenu = open => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.textContent = open ? 'Close' : 'Menu';
  };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $('#navLinks').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  const solid = () => nav.classList.toggle('is-solid', scrollY > 30);
  addEventListener('scroll', solid, { passive: true });
  solid();
  const sections = ['research', 'timeline', 'projects', 'toolkit', 'contact'].map(id => $('#' + id));
  const spy = () => {
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const cur = end ? sections.at(-1) : sections.filter(s => s.getBoundingClientRect().top < innerHeight * .45).at(-1);
    $$('#navLinks a[href^="#"]').forEach(a => {
      if (cur && a.hash === '#' + cur.id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', spy, { passive: true });
  spy();

  /* ---------- hero: absorb and release CO2 ---------- */
  (() => {
    const hero = $('.hero'), cv = $('#sim'), c = cv.getContext('2d');
    const count = $('#simCount'), btn = $('#simToggle');
    const touch = matchMedia('(hover: none)').matches;
    const REACH = 120, CAP = 24;
    let W, H, mols = [], held = 0, running = !calm, visible = true, raf = 0, last = 0, t = 0;
    let user = false, target = { x: 0, y: 0 };
    const sorb = { x: 0, y: 0 };
    const rnd = (a, b) => a + Math.random() * (b - a);

    $('#simbar').hidden = false;
    if (touch) $('#simHint').textContent = 'The gold dot absorbs CO₂. Tap to release it.';

    const make = () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-16, 16), vy: rnd(-16, 16), a: rnd(0, 6.3), w: rnd(-.5, .5), s: rnd(.75, 1.25), held: false, cool: 0 });
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2), ow = W, oh = H;
      W = hero.clientWidth; H = hero.clientHeight;
      cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.round(Math.min(80, Math.max(26, W * H / 15000)));
      if (ow) mols.forEach(m => { m.x *= W / ow; m.y *= H / oh; });
      while (mols.length < n) mols.push(make());
      mols.length = n;
      held = mols.filter(m => m.held).length;
      if (!ow) { sorb.x = W * .55; sorb.y = H * .3; }
      draw();
    };

    function draw() {
      c.clearRect(0, 0, W, H);
      const g = c.createRadialGradient(sorb.x, sorb.y, 0, sorb.x, sorb.y, REACH);
      g.addColorStop(0, 'rgba(244,183,64,.20)'); g.addColorStop(1, 'rgba(244,183,64,0)');
      c.fillStyle = g; c.beginPath(); c.arc(sorb.x, sorb.y, REACH, 0, 7); c.fill();
      for (const m of mols) {
        const dx = Math.cos(m.a) * 11 * m.s, dy = Math.sin(m.a) * 11 * m.s;
        c.globalAlpha = m.held ? 1 : W < 700 ? .36 : .5;
        c.strokeStyle = m.held ? '#f4b740' : '#5f9097'; c.lineWidth = 1.6;
        // two parallel strokes: O=C=O
        const px = -Math.sin(m.a) * 1.8, py = Math.cos(m.a) * 1.8;
        c.beginPath();
        c.moveTo(m.x - dx + px, m.y - dy + py); c.lineTo(m.x + dx + px, m.y + dy + py);
        c.moveTo(m.x - dx - px, m.y - dy - py); c.lineTo(m.x + dx - px, m.y + dy - py);
        c.stroke();
        c.fillStyle = m.held ? '#f4b740' : '#6fa9ad';
        c.beginPath(); c.arc(m.x - dx, m.y - dy, 4 * m.s, 0, 7); c.arc(m.x + dx, m.y + dy, 4 * m.s, 0, 7); c.fill();
        c.fillStyle = m.held ? '#fff3d6' : '#a9c6c8';
        c.beginPath(); c.arc(m.x, m.y, 4.6 * m.s, 0, 7); c.fill();
      }
      c.globalAlpha = 1; c.fillStyle = '#f4b740';
      c.beginPath(); c.arc(sorb.x, sorb.y, 7, 0, 7); c.fill();
    }

    const release = () => {
      mols.forEach(m => {
        if (!m.held) return;
        const a = Math.atan2(m.y - sorb.y, m.x - sorb.x), v = rnd(170, 330);
        m.held = false; m.cool = 2.2; m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v;
      });
      held = 0; count.textContent = 0;
    };

    function step(dt) {
      t += dt;
      if (!user) {
        target.x = W * (.55 + .36 * Math.sin(t * .31)); target.y = H * (.48 + .36 * Math.sin(t * .47 + 1));
      }
      const k = 1 - Math.exp(-dt * (user ? 9 : 2));
      sorb.x += (target.x - sorb.x) * k; sorb.y += (target.y - sorb.y) * k;
      let slot = 0;
      for (const m of mols) {
        m.a += m.w * dt; m.cool -= dt;
        if (!m.held) {
          const dx = sorb.x - m.x, dy = sorb.y - m.y;
          if (m.cool < 0 && held < CAP && dx * dx + dy * dy < REACH * REACH) { m.held = true; held++; count.textContent = held; }
          const sp = Math.hypot(m.vx, m.vy);
          if (sp > 18) { m.vx *= 1 - 1.6 * dt; m.vy *= 1 - 1.6 * dt; }
          m.x += m.vx * dt; m.y += m.vy * dt;
          if (m.x < -20) m.x = W + 20; if (m.x > W + 20) m.x = -20;
          if (m.y < -20) m.y = H + 20; if (m.y > H + 20) m.y = -20;
        } else {
          // held molecules settle into rings around the sorbent
          const ring = slot < 8 ? 0 : 1, n = ring ? 16 : 8, i = ring ? slot - 8 : slot; slot++;
          const a = i / n * 6.283 + t * (ring ? -.35 : .55), r = ring ? 78 : 42;
          const q = 1 - Math.exp(-dt * 5);
          m.x += (sorb.x + Math.cos(a) * r - m.x) * q; m.y += (sorb.y + Math.sin(a) * r - m.y) * q;
        }
      }
      if (!user && held >= CAP) release();
    }

    const loop = now => {
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      step(dt); draw();
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(raf); raf = 0;
      if (running && visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
      btn.textContent = running ? 'Pause animation' : 'Play animation';
    };
    btn.addEventListener('click', () => { running = !running; sync(); });
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const b = hero.getBoundingClientRect(); user = true; target = { x: e.clientX - b.left, y: e.clientY - b.top };
    });
    hero.addEventListener('pointerleave', () => { user = false; });
    hero.addEventListener('click', e => { if (running && !e.target.closest('a,button')) release(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
    new ResizeObserver(size).observe(hero);
    size(); sync();
  })();

  /* ---------- screening dot field ---------- */
  (() => {
    const cv = $('#field'), c = cv.getContext('2d');
    // 62 x 42 grid = exactly 2,604 ionic liquids, 124 of them (every 21st) already in the dataset
    const COLS = 62, ROWS = 42, N = 2604;
    const known = i => i % 21 === (Math.floor(i / COLS) * 5) % 21;
    const isKnown = new Uint8Array(N);
    let left = 124;
    for (let i = 0; i < N && left; i++) if (known(i)) { isKnown[i] = 1; left--; }
    for (let i = 10; left && i < N; i += 97) if (!isKnown[i]) { isKnown[i] = 1; left--; }
    const alpha = new Float32Array(N);
    const steps = [
      { n: 124, cap: 'ionic liquids in the dataset, covering 10,116 CO₂ solubility records.', a: [1, .07] },
      { n: 2604, cap: 'ionic liquids screened by mass-based CO₂ capacity, built from 37 cations.', a: [1, .85] },
      { n: 2480, cap: 'of those are novel: they do not appear in the dataset.', a: [.12, 1] }
    ];
    let cur = 0, from = 124, start = 0, raf = 0, W, H;
    const goal = i => steps[cur].a[isKnown[i] ? 0 : 1];
    const paint = () => {
      c.clearRect(0, 0, W, H);
      const gx = W / COLS, gy = H / ROWS, r = Math.min(gx, gy) * .33;
      for (let i = 0; i < N; i++) {
        c.globalAlpha = alpha[i]; c.fillStyle = isKnown[i] ? '#f4b740' : '#6fc3c1';
        c.beginPath(); c.arc((i % COLS + .5) * gx, (Math.floor(i / COLS) + .5) * gy, isKnown[i] ? r * 1.25 : r, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    };
    const num = $('#fieldNum');
    const tick = now => {
      const p = Math.min(1, (now - start) / 1100), e = 1 - Math.pow(1 - p, 3);
      num.textContent = Math.round(from + (steps[cur].n - from) * e).toLocaleString('en-US');
      for (let i = 0; i < N; i++) if (p === 1 || (i % COLS) / COLS < p * 1.5) alpha[i] += (goal(i) - alpha[i]) * (p === 1 ? 1 : .16);
      paint();
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const go = s => {
      from = steps[cur].n; cur = s;
      $$('[data-step]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.step === s));
      $('#fieldCap').textContent = steps[s].cap;
      cancelAnimationFrame(raf);
      start = calm ? -1e9 : performance.now();
      raf = requestAnimationFrame(tick);
    };
    $$('[data-step]').forEach(b => b.addEventListener('click', () => go(+b.dataset.step)));
    for (let i = 0; i < N; i++) alpha[i] = goal(i);
    new ResizeObserver(() => {
      const d = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d;
      c.setTransform(d, 0, 0, d, 0, 0); paint();
    }).observe(cv);
  })();

  /* ---------- timeline ---------- */
  const gantt = $('#gantt'), now = new Date();
  const month = (now.getFullYear() - 2022) * 12 + now.getMonth() - 10 + now.getDate() / 31;
  $$('[data-now]', gantt).forEach(i => i.style.setProperty('--e', Math.min(56, month).toFixed(2)));
  if (!calm) {
    gantt.classList.add('is-wait');
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { gantt.classList.remove('is-wait'); io.disconnect(); }
    }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(gantt);
  }
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#filters button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('details', gantt).forEach(d => { d.hidden = b.dataset.f !== 'all' && d.dataset.k !== b.dataset.f; });
  });

  /* ---------- toolkit links ---------- */
  const kit = $('#kit'), tools = $$('[data-t]', kit), work = $$('[data-p]', kit);
  let pinned = null;
  const uses = (t, p) => t.dataset.t.split(' ').includes(p.dataset.p);
  const light = el => {
    [...tools, ...work].forEach(x => {
      const on = Boolean(el && (x === el || (el.dataset.t && x.dataset.p && uses(el, x)) || (el.dataset.p && x.dataset.t && uses(x, el))));
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
    });
  };
  kit.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pinned = pinned === b ? null : b; light(pinned);
  });
  kit.addEventListener('pointerover', e => {
    const b = e.target.closest('button'); if (b && e.pointerType === 'mouse') light(b);
  });
  kit.addEventListener('pointerleave', () => light(pinned));
  pinned = tools[0]; light(pinned);

  /* ---------- copy email ---------- */
  const copy = $('#copy');
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText('ajim.che.buet@gmail.com'); copy.textContent = 'Copied'; }
      catch { copy.textContent = 'Copy failed'; }
      setTimeout(() => { copy.textContent = 'Copy email'; }, 2000);
    });
  }
})();
