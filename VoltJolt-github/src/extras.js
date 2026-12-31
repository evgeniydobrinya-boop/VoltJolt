(() => {
  if (location.hostname !== 'gamejolt.com') return;

  const getName = () => localStorage.getItem('vj-user') || '';

  // Падающий снег внутри любого блока
  const snow = (parent, count, size) => {
    const c = document.createElement('canvas');
    c.className = 'vj-snow';
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
    parent.append(c);
    const x = c.getContext('2d');
    const flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), r: (.4 + Math.random()) * size, v: 15 + Math.random() * 25 }));
    let prev;
    const draw = t => {
      if (!c.isConnected) return;
      const w = c.clientWidth, h = c.clientHeight, dt = Math.min((t - (prev ?? t)) / 1000, .05);
      prev = t;
      const d = devicePixelRatio || 1;
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.7)';
      for (const f of flakes) {
        f.y = (f.y + f.v * dt / (h || 1)) % 1;
        x.beginPath();
        x.arc(f.x * w + Math.sin(f.y * 12 + f.r * 7) * 6, f.y * h, f.r, 0, 7);
        x.fill();
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  };

  // Приветствие, потом VoltJolt. Один раз за запуск
  const splash = () => {
    if (!window.vj.on('splash') || !window.vj.on('anim')) return;
    const t0 = Number(sessionStorage.getItem('vj-hi')) || Date.now();
    sessionStorage.setItem('vj-hi', t0);
    const past = Date.now() - t0;
    if (past >= 6600) return;
    const at = (ms, fn) => setTimeout(fn, Math.max(0, ms - past));
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:var(--vj-bg,#120c22);pointer-events:none';
    const text = document.createElement('div');
    text.style.cssText = 'font:700 34px sans-serif;color:var(--vj-text,#f1ecff);position:relative;z-index:1;opacity:0;text-align:center';
    box.append(text);
    document.body.append(box);
    snow(box, 130, 2.5);
    const fade = [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .7 }, { opacity: 0 }];
    const n = getName();
    const hi = t0 % 2 ? ['Здравствуйте', ''] : ['Как поживаете', '?'];
    const hello = () => {
      text.textContent = hi[0] + (n ? ', ' + n : '') + hi[1];
      text.animate(fade, 3600).currentTime = past;
      text.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1200, easing: 'steps(24)' }).currentTime = past;
    };
    const brand = () => {
      text.textContent = 'VoltJolt';
      text.style.color = 'var(--vj-accent)';
      text.animate(fade, 2400).currentTime = Math.max(0, past - 3600);
    };
    if (past < 3600) { hello(); at(3600, brand); } else brand();
    at(6000, () => box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }));
    at(6600, () => box.remove());
  };

  const start = () => {
    splash();
    const born = Date.now();
    let last = 0;
    setInterval(() => {
      const count = +(document.title.match(/\((\d+)\+?\)/)?.[1] || 0);
      if (count > last && Date.now() - born > 10000) { window.vj.play('notify'); window.vj.notify?.(count); }
      last = count;
      const nav = document.getElementById('shell-top-nav');
      if (nav && !nav.querySelector('.vj-snow')) snow(nav, 60, 1.6);
      // вышел из аккаунта: забываем имя
      if (document.querySelector('input[type="password"]') && location.pathname === '/login') {
        localStorage.removeItem('vj-user');
      }
      // только приветствие самого сайта: текст постов и чата сюда не попадает
      const m = document.querySelector('.post-add-button .-username')?.textContent.match(/@([\w.-]+)/);
      if (m) localStorage.setItem('vj-user', m[1]);
    }, 2000);
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
