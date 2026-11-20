(() => {
  const root = document.getElementById('pet'), body = document.getElementById('pet-body');
  const canvas = document.getElementById('pet-canvas'), bubble = document.getElementById('pet-bubble');
  const moodPanel = document.getElementById('pet-mood'), menu = document.getElementById('pet-menu');
  let mood = 'idle', gesture = null, suppressClick = false, following = false, frame = 0, lastStep = 0;
  let pointer = { x: innerWidth - 130, y: innerHeight - 160 };
  function draw(name = mood) {
    const map = FOX_POSES[name] || FOX_POSES.idle;
    canvas.width = map[0].length * FOX_SCALE; canvas.height = map.length * FOX_SCALE;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < map.length; y++) for (let x = 0; x < map[y].length; x++) {
      const color = FOX_PALETTE[map[y][x]];
      if (color) { ctx.fillStyle = color; ctx.fillRect(x * FOX_SCALE, y * FOX_SCALE, FOX_SCALE, FOX_SCALE); }
    }
  }
  function place(x, y) {
    const ticker = document.documentElement.dataset.theme === 'arcade' ? 32 : 8;
    root.style.left = `${Math.max(4, Math.min(innerWidth - root.offsetWidth - 4, x))}px`;
    root.style.top = `${Math.max(6, Math.min(innerHeight - root.offsetHeight - ticker, y))}px`;
    root.style.right = 'auto'; root.style.bottom = 'auto';
  }
  function closePanels() { moodPanel.classList.add('hidden'); menu.classList.add('hidden'); body.setAttribute('aria-expanded', 'false'); }
  function openPanel(panel) {
    closePanels(); panel.classList.remove('hidden');
    const rect = body.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, rect.right - panel.offsetWidth))}px`;
    panel.style.top = `${Math.max(8, Math.min(innerHeight - panel.offsetHeight - 36, rect.top - panel.offsetHeight - 12))}px`;
    body.setAttribute('aria-expanded', 'true');
  }
  function explore() {
    document.getElementById('nav-explore').click();
    document.getElementById('query').scrollIntoView({ block: 'center', behavior: 'auto' });
    document.getElementById('query').focus(); closePanels(); draw('happy');
    setTimeout(() => draw(), 1500);
  }
  body.addEventListener('click', () => {
    if (suppressClick) return;
    if (!moodPanel.classList.contains('hidden')) closePanels(); else openPanel(moodPanel);
  });
  body.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const rect = root.getBoundingClientRect();
    gesture = { startX: event.clientX, startY: event.clientY, dx: event.clientX - rect.left, dy: event.clientY - rect.top, dragging: false };
    body.setPointerCapture(event.pointerId);
  });
  body.addEventListener('pointermove', event => {
    if (!gesture) return;
    if (!gesture.dragging && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 6) return;
    gesture.dragging = true; suppressClick = true; closePanels();
    root.classList.add('is-held'); document.body.classList.add('is-pet-drag');
    place(event.clientX - gesture.dx, event.clientY - gesture.dy);
  });
  function finishGesture() {
    gesture = null; root.classList.remove('is-held'); document.body.classList.remove('is-pet-drag');
    setTimeout(() => { suppressClick = false; }, 100);
  }
  body.addEventListener('pointerup', finishGesture); body.addEventListener('pointercancel', finishGesture);
  root.addEventListener('contextmenu', event => { event.preventDefault(); openPanel(menu); menu.querySelector('button').focus(); });
  moodPanel.addEventListener('click', event => {
    const selected = event.target.closest('[data-mood]'); if (!selected) return;
    mood = selected.dataset.mood; draw();
    moodPanel.querySelectorAll('[data-mood]').forEach(b => b.setAttribute('aria-pressed', String(b === selected)));
    const labels = { happy: '一起发现有意思的回答。', sad: '慢慢来，我们再想一想。', curious: '这个问题，值得再了解一点。', sleep: '我先在这里休息一会儿。', angry: '换个角度，再看一次！' };
    bubble.textContent = labels[mood]; closePanels(); body.focus();
  });
  function followStep(ts) {
    if (!following) { frame = 0; return; }
    if (!gesture && moodPanel.classList.contains('hidden') && menu.classList.contains('hidden') && ts - lastStep > 75) {
      const rect = root.getBoundingClientRect(), tx = pointer.x - rect.width - 45, ty = pointer.y - rect.height / 2;
      const dx = tx - rect.left, dy = ty - rect.top, distance = Math.hypot(dx, dy);
      if (distance > 14) { const step = Math.min(distance, 13); place(rect.left + dx / distance * step, rect.top + dy / distance * step); draw(Math.floor(ts / 150) % 2 ? 'runA' : 'runB'); }
      else draw();
      lastStep = ts;
    }
    frame = requestAnimationFrame(followStep);
  }
  function setFollowing(value) {
    following = value; root.classList.toggle('is-following', value);
    menu.querySelector('[data-act="follow"]').textContent = value ? '取消跟随' : '跟着我';
    if (value && !frame) frame = requestAnimationFrame(followStep);
    if (!value) { cancelAnimationFrame(frame); frame = 0; draw(); }
  }
  menu.addEventListener('click', event => {
    const action = event.target.closest('[data-act]')?.dataset.act; if (!action) return;
    closePanels();
    if (action === 'enter') explore();
    else if (action === 'account') document.getElementById('nav-account').click();
    else if (action === 'follow') setFollowing(!following);
    else if (action === 'idle') setFollowing(false);
    else if (action === 'replay') {
      document.getElementById('nav-explore').click();
      const stage = document.querySelector('.context-stage'); stage.classList.remove('is-entering');
      void stage.offsetWidth; stage.classList.add('is-entering');
      setTimeout(() => stage.classList.remove('is-entering'), 500);
    }
  });
  bubble.addEventListener('click', explore);
  document.addEventListener('pointermove', event => { pointer = { x: event.clientX, y: event.clientY }; });
  document.addEventListener('pointerdown', event => { if (!root.contains(event.target)) closePanels(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && (!moodPanel.classList.contains('hidden') || !menu.classList.contains('hidden'))) { closePanels(); body.focus(); } });
  window.addEventListener('resize', () => { closePanels(); if (root.style.left) { const rect = root.getBoundingClientRect(); place(rect.left, rect.top); } });
  document.addEventListener('zhitan:theme', () => { closePanels(); draw(); });
  setInterval(() => {
    if (mood !== 'idle' || gesture || following || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    draw('blink'); setTimeout(() => { if (mood === 'idle' && !gesture && !following) draw(); }, 180);
  }, 6500);
  draw();
})();
