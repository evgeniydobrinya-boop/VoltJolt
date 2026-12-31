(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const PRESETS = [
    { name: 'Фиолетовая', c: ['#120c22', '#1e1538', '#b388ff', '#f1ecff'], g: ['#2a1055', '#7b2ff7', '#f107a3'] },
    { name: 'Ночной вольт', c: ['#0b0d17', '#151929', '#ffe14a', '#eef0ff'], g: ['#0b0d17', '#1f3a8a', '#ffe14a'] },
    { name: 'Монохром', c: ['#000000', '#151515', '#ffffff', '#f2f2f2'], g: ['#000000', '#333333', '#999999'] },
  ];
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let colors = read('vj-theme', PRESETS[0].c);
  let look = read('vj-look', { g: PRESETS[0].g, mode: null, shapes: true });
  const apply = () => ['bg', 'card', 'accent', 'text'].forEach((k, i) => document.documentElement?.style.setProperty('--vj-' + k, colors[i]));
  apply();

  const db = (mode, fn) => new Promise((ok, fail) => {
    const open = indexedDB.open('vj', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('files', mode);
      const req = fn(tx.objectStore('files'));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = () => fail(tx.error);
    };
  });
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };

  const init = async () => {
    apply();
    const css = el('style'), fontCss = el('style'), iconCss = el('style');
    const layer = el('div');
    let file, fileUrl;

    // ── Фон ──
    // фигуры рисуются на крошечном холсте и растягиваются: размытие почти бесплатное
    const blobs = () => {
      const canvas = el('canvas');
      canvas.style.cssText = 'width:100%;height:100%';
      const x = canvas.getContext('2d');
      let last = 0;
      const draw = now => {
        if (last && !canvas.parentNode) return;
        const moving = window.vj.on('anim');
        if (!last || (moving && now - last > 40)) {
          last = now || 1;
          const w = Math.ceil(innerWidth / 10), h = Math.ceil(innerHeight / 10), m = Math.max(w, h), t = moving ? now / 1000 : 0;
          if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
          const [a, b, c] = look.g;
          const back = x.createLinearGradient(0, 0, w, h);
          back.addColorStop(0, a);
          back.addColorStop(.65, b);
          back.addColorStop(1, a);
          x.filter = 'none';
          x.fillStyle = back;
          x.fillRect(0, 0, w, h);
          x.filter = 'blur(' + Math.max(4, m / 28) + 'px)';
          if (look.shapes) for (let i = 0; i < 6; i++) {
            const r = m * (.11 + (i % 3) * .045);
            x.save();
            x.translate(w * (.5 + .48 * Math.sin(t * (.09 + i * .013) + i * 2.1)), h * (.5 + .46 * Math.cos(t * (.07 + i * .017) + i * 1.3)));
            x.rotate(t * .12 * (i % 2 ? 1 : -1) + i);
            x.globalAlpha = .85;
            x.fillStyle = [c, b, a][i % 3];
            x.beginPath();
            if (i % 3 === 0) x.arc(0, 0, r, 0, 7);
            else if (i % 3 === 1) x.roundRect(-r, -r, r * 2, r * 2, r * .45);
            else { x.moveTo(0, -r * 1.2); x.lineTo(r * 1.1, r * .8); x.lineTo(-r * 1.1, r * .8); }
            x.fill();
            x.restore();
          }
        }
        requestAnimationFrame(draw);
      };
      draw(0);
      return canvas;
    };
    // мелкое зерно, как на матовом стекле
    const grain = () => {
      const n = el('div');
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="160" height="160" filter="url(#n)"/></svg>';
      n.style.cssText = 'position:absolute;inset:0;opacity:.11;background-image:url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
      return n;
    };
    const paint = () => {
      const mode = look.mode || (file ? 'file' : 'site');
      layer.replaceChildren();
      layer.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden';
      css.textContent = '';
      if (mode === 'site' || (mode === 'file' && !file)) return;
      if (mode === 'file') {
        const video = file.type.startsWith('video/');
        const media = el(video ? 'video' : 'img', video ? { autoplay: true, loop: true, muted: true, playsInline: true } : {});
        media.src = fileUrl;
        media.style.cssText = 'width:100%;height:100%;object-fit:cover;filter:brightness(.55)';
        layer.append(media);
      } else {
        layer.append(blobs(), grain());
      }
      css.textContent = 'html{background:var(--vj-bg)!important}body,#shell-body{background:transparent!important}';
    };
    const clearWrappers = () => {
      if (!css.textContent) return;
      document.querySelectorAll('#shell-body div:not(.post-card *)').forEach(n => {
        if (n.offsetHeight >= innerHeight * .9 && n.offsetWidth >= innerWidth * .6 && !n.closest('.modal,.popper,.shell-pane') && !/fixed|sticky/.test(getComputedStyle(n).position))
          n.style.setProperty('background', 'transparent', 'important');
      });
    };
    const useFile = blob => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
      file = blob;
      fileUrl = blob && URL.createObjectURL(blob);
      paint();
    };
    const useFont = async blob => {
      if (!blob) { fontCss.textContent = ''; return; }
      const face = new FontFace('vj-user', await blob.arrayBuffer());
      await face.load();
      document.fonts.forEach(f => f.family.includes('vj-user') && document.fonts.delete(f));
      document.fonts.add(face);
      fontCss.textContent = 'body,body *:not(.jolticon){font-family:vj-user,sans-serif!important}';
    };

    // ── Значок: внутри приложения и у окна ──
    const useIcon = src => new Promise((ok, fail) => {
      const invoke = rgba => window.__TAURI_INTERNALS__?.invoke('set_icon', { rgba }).catch(e => console.warn('VoltJolt: значок окна', e));
      if (!src) { iconCss.textContent = ''; invoke([]); return ok(); }
      const img = new Image();
      img.onerror = () => fail(new Error('не картинка'));
      img.onload = () => {
        const canvas = el('canvas', { width: 128, height: 128 }), x = canvas.getContext('2d');
        const k = 128 / Math.max(img.width, img.height);
        x.drawImage(img, (128 - img.width * k) / 2, (128 - img.height * k) / 2, img.width * k, img.height * k);
        const data = canvas.toDataURL();
        iconCss.textContent = `.auth-logo img,.navbar-item[href="/"]>img{content:url("${data}")!important}`;
        localStorage.setItem('vj-icon', data);
        invoke(Array.from(x.getImageData(0, 0, 128, 128).data));
        ok();
      };
      img.src = src;
    });

    // ── Панель на весь экран ──
    const host = el('div');
    const ui = host.attachShadow({ mode: 'open' });
    ui.append(el('style', { textContent: `
      *{box-sizing:border-box;font:14px/1.35 'Segoe UI',sans-serif;color:var(--vj-text)}
      .gear{position:fixed;right:16px;bottom:16px;z-index:99999;width:46px;height:46px;border:0;border-radius:14px;background:var(--vj-accent);font-size:21px;cursor:pointer;transition:opacity .25s,transform .25s}
      .gear.mini{width:36px;height:36px;font-size:17px;opacity:.75}
      .gear.off{opacity:0;transform:scale(.3);pointer-events:none}
      .panel{position:fixed;inset:0;z-index:100000;overflow:auto;padding:clamp(12px,4vw,48px);background:color-mix(in srgb,var(--vj-bg),transparent 6%);animation:in .25s ease-out}
      .panel[hidden]{display:none}
      @keyframes in{from{opacity:0;transform:scale(1.04)}}
      header{display:flex;justify-content:space-between;align-items:center;max-width:1100px;margin:0 auto 16px}
      h2{font-size:clamp(20px,4vw,30px);font-weight:700}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px;max-width:1100px;margin:auto}
      section{display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:18px;background:var(--vj-card);border:1px solid #ffffff1a}
      h3{font-size:16px;font-weight:700}
      button,.pick,select,input[type=text],textarea{border:1px solid #ffffff2b;border-radius:10px;background:var(--vj-bg);padding:8px 12px;cursor:pointer;text-align:center}
      button:hover,.pick:hover{border-color:var(--vj-accent)}
      .row{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .row>.grow{flex:1;min-width:0}
      input[type=color]{width:48px;height:28px;border:0;padding:0;background:none}
      input[type=checkbox],input[type=range]{accent-color:var(--vj-accent)}
      textarea{width:100%;text-align:left;cursor:text;resize:vertical}
      .grow{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .msg{opacity:.7;text-align:center;margin-top:12px}
    ` }));
    const msg = el('div', { className: 'msg' });
    const grid = el('div', { className: 'grid' });
    const close = () => panel.hidden = true;
    const panel = el('div', { className: 'panel', hidden: true },
      el('header', {}, el('h2', { textContent: 'VoltJolt' }), el('button', { textContent: '✕ Закрыть', onclick: close })), grid, msg);
    panel.onclick = e => { if (e.target === panel) close(); };

    const section = title => { const s = el('section', {}, el('h3', { textContent: title })); grid.append(s); return s; };
    const row = (name, control) => el('label', { className: 'row' }, el('span', { textContent: name }), control);
    const save = () => { write('vj-theme', colors); write('vj-look', look); apply(); paint(); };
    const refresh = () => { grid.replaceChildren(); build(); };
    const picker = (name, list, i) => {
      const input = el('input', { type: 'color', value: list()[i] });
      input.oninput = () => { list()[i] = input.value; save(); };
      return row(name, input);
    };
    const chooser = (accept, use, remove) => {
      const input = el('input', { type: 'file', accept, hidden: true });
      input.onchange = async () => {
        const f = input.files[0];
        if (!f) return;
        try { await use(f); msg.textContent = 'Готово: ' + f.name; }
        catch (e) { msg.textContent = 'Файл не подошёл: ' + e.message; }
      };
      return el('div', { className: 'row' }, el('label', { className: 'pick grow' }, 'Выбрать файл', input), el('button', { textContent: 'Убрать', onclick: remove }));
    };
    const stored = (key, accept, use) => chooser(accept,
      async f => { await use(f); await db('readwrite', s => s.put(f, key)); },
      async () => { await use(null); await db('readwrite', s => s.delete(key)); });

    const build = () => {
      for (const add of window.vj.sections) add({ section, row, el, refresh });
      const themes = section('Темы');
      const mine = read('vj-themes', []);
      [...PRESETS, ...mine].forEach((t, i) => {
        const pick = el('button', { className: 'grow', textContent: t.name, onclick: () => {
          colors = [...t.c];
          look = { ...look, g: [...t.g], mode: t.mode === undefined ? look.mode : t.mode };
          save();
          refresh();
        } });
        pick.style.borderLeft = `10px solid ${t.c[2]}`;
        const line = el('div', { className: 'row' }, pick);
        const own = i - PRESETS.length;
        if (own >= 0) line.append(el('button', { textContent: '✕', onclick: () => { mine.splice(own, 1); write('vj-themes', mine); refresh(); } }));
        themes.append(line);
      });
      const name = el('input', { type: 'text', className: 'grow', placeholder: 'Название своей темы', maxLength: 30 });
      themes.append(el('div', { className: 'row' }, name, el('button', { textContent: 'Сохранить', onclick: () => {
        write('vj-themes', [...mine, { name: name.value.trim() || 'Моя тема ' + (mine.length + 1), c: colors, g: look.g, mode: look.mode }]);
        refresh();
      } })));

      const tint = section('Цвета');
      ['Фон', 'Карточки', 'Акцент', 'Текст'].forEach((n, i) => tint.append(picker(n, () => colors, i)));

      const back = section('Фон');
      const mode = el('select', {}, ...[['site', 'Как на сайте'], ['grad', 'Градиент с фигурами'], ['file', 'Картинка, гиф, видео']].map(([value, textContent]) => el('option', { value, textContent })));
      mode.value = look.mode || (file ? 'file' : 'site');
      mode.onchange = () => { look.mode = mode.value; save(); };
      back.append(mode);
      ['Градиент 1', 'Градиент 2', 'Фигуры'].forEach((n, i) => back.append(picker(n, () => look.g, i)));
      const shapes = el('input', { type: 'checkbox', checked: look.shapes });
      shapes.onchange = () => { look.shapes = shapes.checked; save(); };
      back.append(row('Движущиеся фигуры', shapes), stored('bg', 'image/*,video/mp4,video/webm', blob => { look.mode = blob ? 'file' : 'site'; write('vj-look', look); useFile(blob); mode.value = look.mode; }));

      const other = section('Шрифт и значок');
      other.append(el('span', { textContent: 'Шрифт' }), stored('font', '.ttf,.otf,.woff,.woff2', useFont), el('span', { textContent: 'Значок' }),
        chooser('image/*', async f => {
          const url = URL.createObjectURL(f);
          try { await useIcon(url); } finally { URL.revokeObjectURL(url); }
        }, () => { localStorage.removeItem('vj-icon'); useIcon(null); }));

      const fx = section('Эффекты и звук');
      for (const [key, label] of [['anim', 'Анимации'], ['snow', 'Снег'], ['fx', 'Эффект лайка'], ['splash', 'Приветствие'], ['preview', 'Предпросмотр ссылок'], ['sound', 'Звуки']]) {
        const box = el('input', { type: 'checkbox', checked: window.vj.on(key) });
        box.onchange = () => window.vj.set(key, box.checked);
        fx.append(row(label, box));
      }
      const vol = el('input', { type: 'range', min: 0, max: 1, step: .05, value: window.vj.on('vol') });
      vol.onchange = () => { window.vj.set('vol', +vol.value); window.vj.play('notify'); };
      fx.append(row('Громкость', vol));
    };

    const open = () => { refresh(); panel.hidden = false; };
    const gear = el('button', { className: 'gear', textContent: '🎨', title: 'Оформление (Ctrl+Shift+V)', onclick: open });
    ui.append(panel, gear);
    addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyV') { e.preventDefault(); panel.hidden ? open() : close(); }
    }, true);

    // кнопка прячется, когда открыт чат, панель, окно или идёт набор текста
    const shown = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth; };
    let path = location.pathname, tick = 0;
    setInterval(() => {
      const find = q => [...document.querySelectorAll(q)].find(shown);
      const send = find('.chat-window-send');
      gear.classList.toggle('off', !!find('.modal') || !!document.activeElement?.matches('input, textarea, [contenteditable="true"]'));
      gear.classList.toggle('mini', !!(send || find('.shell-pane')));
      gear.style.bottom = send ? innerHeight - send.getBoundingClientRect().top + 8 + 'px' : '';
      if (location.pathname !== path) { path = location.pathname; close(); }
      if (tick++ % 5) return;
      for (const n of [css, fontCss, iconCss]) if (!n.isConnected) document.documentElement.append(n);
      for (const n of [layer, host]) if (!n.isConnected) document.body.append(n);
      clearWrappers();
    }, 300);

    try { useFile(await db('readonly', s => s.get('bg'))); } catch (e) { msg.textContent = 'Фон не восстановлен: ' + e.message; paint(); }
    try { await useFont(await db('readonly', s => s.get('font'))); } catch (e) { msg.textContent = 'Шрифт не восстановлен: ' + e.message; }
    const icon = localStorage.getItem('vj-icon');
    if (icon) useIcon(icon).catch(e => console.warn(e));
    navigator.storage?.persist?.();
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', init) : init();
})();
