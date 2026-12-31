(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const app = { tray: true, toast: true, compact: false, ...read('vj-app', {}) };
  const invoke = (cmd, args) => window.__TAURI_INTERNALS__?.invoke(cmd, args).catch(e => console.warn('VoltJolt:', cmd, e));
  const mark = () => document.documentElement?.classList.toggle('vj-compact', app.compact);
  invoke('set_tray', { on: app.tray });
  window.vj.notify = count => { if (app.toast) invoke('notify', { count }); };

  // ── Избранное ──
  const favs = () => read('vj-favs', []);
  const kind = url => url.startsWith('/p/') ? 'Посты' : url.startsWith('/games/') ? 'Игры' : 'Люди';
  const addFav = f => {
    write('vj-favs', [f, ...favs().filter(x => x.url !== f.url)]);
    window.vj.play('like');
  };
  // обёртка поста в ленте: прямой ребёнок списка
  const wrapOf = card => {
    for (let n = card, i = 0; i < 6 && n.parentElement; i++, n = n.parentElement)
      if (n.parentElement.querySelectorAll('.post-card').length > 1) return n;
    return card;
  };
  const fromCard = card => {
    let a, who;
    for (let n = card, i = 0; i < 5 && n && n.querySelectorAll('.post-card').length <= 1; i++, n = n.parentElement) {
      a ||= n.querySelector('a[href*="/p/"]');
      who ||= n.querySelector('a[href*="/@"]')?.getAttribute('href').split('/@')[1].split(/[/?#]/)[0];
    }
    const url = a ? new URL(a.href).pathname : location.pathname.startsWith('/p/') ? location.pathname : null;
    return url && { url, title: who ? '@' + who : 'Пост', sub: (card.querySelector('.content-viewer')?.textContent || card.textContent).trim().slice(0, 90) };
  };
  const pageFav = () => {
    const p = location.pathname;
    const user = p.match(/^\/@([\w.-]+)/);
    if (user) return { url: '/@' + user[1], title: '@' + user[1], sub: 'Профиль' };
    if (/^\/(games\/[^/]+\/\d+|p\/[^/]+)/.test(p)) return { url: p, title: document.title.replace(/^\(\d+\+?\)\s*/, '').slice(0, 70), sub: p.startsWith('/p/') ? 'Пост' : 'Игра' };
  };

  // ── Разделы в панели ──
  window.vj.sections.push(({ section, row, el, refresh }) => {
    const fav = section('⭐ Избранное');
    const here = pageFav();
    if (here) fav.append(el('button', { textContent: '+ Добавить эту страницу', onclick: () => { addFav(here); refresh(); } }));
    const list = favs();
    if (!list.length) fav.append(el('span', { textContent: 'Пусто. Наведи на пост и жми ☆.' }));
    for (const type of ['Посты', 'Игры', 'Люди']) {
      const items = list.filter(f => kind(f.url) === type);
      if (!items.length) continue;
      fav.append(el('h3', { textContent: type }));
      for (const f of items) fav.append(el('div', { className: 'row' },
        el('button', { className: 'grow', textContent: f.title + ' · ' + f.sub.slice(0, 45), onclick: () => location.assign(f.url) }),
        el('button', { textContent: '✕', onclick: () => { write('vj-favs', favs().filter(x => x.url !== f.url)); refresh(); } })));
    }

    const user = location.pathname.match(/^\/@([\w.-]+)/)?.[1];
    if (user) {
      const notes = read('vj-notes', {}), key = user.toLowerCase();
      const note = el('textarea', { value: notes[key] || '', placeholder: 'Видишь только ты', rows: 3, maxLength: 300 });
      note.oninput = () => { notes[key] = note.value; write('vj-notes', notes); };
      section('📝 Заметка о @' + user).append(note);
    }

    const area = (title, key, fallback, hint) => {
      const t = el('textarea', { value: read(key, fallback), placeholder: hint, rows: 4 });
      t.oninput = () => write(key, t.value);
      section(title).append(t);
    };
    area('🙈 Фильтр ленты', 'vj-filter', '', 'Слова или @ники через запятую');
    area('💬 Быстрые фразы', 'vj-phrases', 'Привет!\nЩа гляну\nТоп, спасибо', 'Одна фраза на строку');

    const box = section('🖥 Приложение');
    for (const [key, label] of [['tray', 'Крестик сворачивает в трей'], ['toast', 'Уведомления Windows'], ['compact', 'Компактный режим']]) {
      const c = el('input', { type: 'checkbox', checked: app[key] });
      c.onchange = () => {
        app[key] = c.checked;
        write('vj-app', app);
        mark();
        if (key === 'tray') invoke('set_tray', { on: c.checked });
      };
      box.append(row(label, c));
    }
  });

  // ── Кнопки на странице ──
  const make = (tag, css, text = '') => Object.assign(document.createElement(tag), { textContent: text, style: css });
  const round = 'position:fixed;z-index:99997;display:none;width:32px;height:32px;padding:0;border:1px solid var(--vj-accent);border-radius:50%;background:var(--vj-card);color:var(--vj-accent);font-size:17px;cursor:pointer';
  addEventListener('DOMContentLoaded', () => {
    mark();
    const star = make('button', round, '☆'), talk = make('button', round, '💬'), menu = make('div', 'position:fixed;z-index:99998;display:none;flex-direction:column;gap:4px;padding:8px;max-width:min(280px,90vw);max-height:40vh;overflow:auto;border-radius:12px;background:var(--vj-card);border:1px solid var(--vj-accent)');
    star.title = 'В избранное';
    talk.title = 'Быстрые фразы';
    document.body.append(star, talk, menu);
    let card;
    star.onclick = () => {
      const f = card?.isConnected && fromCard(card);
      if (f) { addFav(f); star.textContent = '★'; }
      else star.textContent = '✕';
    };
    document.addEventListener('mouseover', e => {
      const c = e.target.closest?.('.post-card');
      if (!c) return;
      card = c;
      const r = c.getBoundingClientRect();
      star.textContent = '☆';
      star.style.display = 'block';
      star.style.left = Math.min(r.right + 8, innerWidth - 40) + 'px';
      star.style.top = Math.max(70, Math.min(r.top, innerHeight - 40)) + 'px';
    });
    document.addEventListener('scroll', () => { star.style.display = 'none'; }, true);

    talk.onclick = () => {
      if (menu.style.display !== 'none') { menu.style.display = 'none'; return; }
      menu.replaceChildren(...read('vj-phrases', 'Привет!\nЩа гляну\nТоп, спасибо').split('\n').filter(s => s.trim()).map(text => {
        const b = make('button', 'padding:8px 10px;border:0;background:var(--vj-bg);color:var(--vj-text);text-align:left;cursor:pointer', text);
        b.onclick = () => {
          const input = document.querySelector('.chat-window-send [contenteditable="true"]');
          menu.style.display = 'none';
          if (!input) return;
          input.focus();
          document.execCommand('insertText', false, text);
        };
        return b;
      }));
      menu.style.display = 'flex';
      menu.style.left = talk.style.left;
      menu.style.bottom = innerHeight - talk.getBoundingClientRect().top + 6 + 'px';
    };

    let path = location.pathname;
    setInterval(() => {
      const send = document.querySelector('.chat-window-send')?.getBoundingClientRect();
      talk.style.display = send?.width ? 'block' : 'none';
      if (send?.width) { talk.style.left = send.left + 8 + 'px'; talk.style.top = send.top - 40 + 'px'; }
      else menu.style.display = 'none';
      if (location.pathname !== path) { path = location.pathname; star.style.display = 'none'; }

      // фильтр: на странице самого поста ничего не прячем
      const words = path.startsWith('/p/') ? [] : read('vj-filter', '').toLowerCase().split(/[,\n]/).map(w => w.trim()).filter(Boolean);
      document.querySelectorAll('.vj-hidden').forEach(n => { if (!words.length) n.classList.remove('vj-hidden'); });
      if (!words.length) return;
      document.querySelectorAll('.post-card').forEach(c => {
        const wrap = wrapOf(c), text = wrap.textContent.toLowerCase();
        wrap.classList.toggle('vj-hidden', words.some(w => text.includes(w)));
      });
    }, 500);
  });
})();
