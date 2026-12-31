(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const spring = 'cubic-bezier(.2,.9,.25,1.3)';
  const make = (tag, css, text = '') => {
    const n = document.createElement(tag);
    n.style.cssText = css;
    n.textContent = text;
    return n;
  };

  // ── Лайк и дизлайк как в Telegram ──
  const burst = (x, y, emoji) => {
    const put = (text, size) => {
      const n = make('div', `position:fixed;left:${x}px;top:${y}px;z-index:2147483646;pointer-events:none;font-size:${size}px;line-height:1;translate:-50% -50%`, text);
      document.body.append(n);
      return n;
    };
    const gone = (n, frames, options) => n.animate(frames, { fill: 'both', ...options }).finished.then(() => n.remove());
    gone(put(emoji, 38), [
      { transform: 'translateY(0) scale(.2)', opacity: 0 },
      { transform: 'translateY(-34px) scale(1.35)', opacity: 1, offset: .35 },
      { transform: 'translateY(-30px) scale(1)', opacity: 1, offset: .65 },
      { transform: 'translateY(0) scale(.45)', opacity: 0 },
    ], { duration: 850, easing: 'ease-out' });
    for (let i = 0; i < 7; i++) {
      const angle = i / 7 * Math.PI * 2 + Math.random() * .5, far = 28 + Math.random() * 20;
      gone(put(emoji, 14), [
        { transform: 'translate(0,0) scale(.3)', opacity: 1 },
        { transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far}px) scale(1)`, opacity: 0 },
      ], { duration: 550, delay: 80, easing: 'cubic-bezier(.1,.8,.3,1)' });
    }
    const ring = put('', 0);
    ring.style.cssText += ';width:34px;height:34px;border-radius:50%;border:2px solid var(--vj-accent)';
    gone(ring, [{ scale: .3, opacity: 1 }, { scale: 1.8, opacity: 0 }], { duration: 450, easing: 'ease-out' });
  };

  // ── Реакции в чатах ──
  const REACTION = 'div[style*="inline-flex"][style*="user-select: none"], .sticker-reactions .-item';
  const pop = n => n.animate([
    { transform: 'scale(0) rotate(-25deg)' },
    { transform: 'scale(1.45) rotate(10deg)', offset: .55 },
    { transform: 'scale(.9) rotate(-4deg)', offset: .8 },
    { transform: 'scale(1)' },
  ], { duration: 520, easing: 'ease-out' });
  addEventListener('DOMContentLoaded', () => new MutationObserver(list => {
    const found = new Set();
    for (const m of list) {
      if (m.type === 'characterData') {
        const r = m.target.parentElement?.closest(REACTION);
        if (r) found.add(r);
      }
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches(REACTION)) found.add(n);
        n.querySelectorAll(REACTION).forEach(r => found.add(r));
      }
    }
    found.forEach(n => n.closest('[data-vj-ghost]') || pop(n));
  }).observe(document.body, { childList: true, subtree: true, characterData: true }));

  // реакция исчезает: помним, где она была, и сжимаем копию
  const live = new Map();
  const track = () => {
    const now = [...document.querySelectorAll(REACTION)].filter(n => !n.closest('[data-vj-ghost]'));
    const gone = [...live].filter(([n]) => !n.isConnected);
    gone.forEach(([n]) => live.delete(n));
    now.forEach(n => live.set(n, { rect: n.getBoundingClientRect(), key: n.querySelector('img')?.src }));
    if (gone.length > 3) return; // это не реакция, а смена чата
    for (const [n, { rect: r, key }] of gone) {
      if (!r.width) continue;
      // сайт мог просто перерисовать ту же реакцию
      if (now.some(m => m.querySelector('img')?.src === key && Math.abs(live.get(m).rect.left - r.left) < 30 && Math.abs(live.get(m).rect.top - r.top) < 30)) continue;
      const ghost = n.cloneNode(true);
      ghost.dataset.vjGhost = 1;
      Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 99990, pointerEvents: 'none' });
      document.body.append(ghost);
      ghost.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5) rotate(-12deg)', offset: .35 }, { transform: 'scale(0) rotate(40deg)', opacity: 0 }], { duration: 480, fill: 'forwards' }).finished.then(() => ghost.remove());
    }
  };
  setInterval(track, 150);

  let passing = false;
  window.addEventListener('click', e => {
    const el = e.target.closest?.('.post-text .-page-cut-bottom a, .post-text .-page-cut-bottom button');
    if (passing || !el || !/^\s*(less|свернуть|меньше)\s*$/i.test(el.textContent)) return;
    const text = el.closest('.post-text').querySelector(':scope > .page-cut + .content-viewer');
    if (!text) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (text.dataset.vjClosing) return;
    text.dataset.vjClosing = 1;
    const height = text.offsetHeight;
    const fold = text.animate([{ height: height + 'px', opacity: 1, overflow: 'hidden' }, { height: '0px', opacity: 0, overflow: 'hidden' }],
      { duration: Math.min(1100, 400 + height / 4), easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
    // держим кнопку на экране, пока статья складывается
    let on = true;
    const follow = () => { if (!on) return; el.scrollIntoView({ block: 'nearest' }); requestAnimationFrame(follow); };
    follow();
    fold.finished.then(() => {
      on = false;
      passing = true;
      el.click();
      passing = false;
      setTimeout(() => { fold.cancel(); delete text.dataset.vjClosing; }, 300);
    });
  }, true);

  // ── Анимации панелей и профиля ──
  const stagger = (list, limit = 20) => [...list].slice(0, limit).forEach((n, i) =>
    n.animate([{ opacity: 0, transform: 'translateY(18px) scale(.85)' }, {}], { duration: 380, delay: i * 40, easing: spring, fill: 'backwards' }));
  const profileButtons = () => {
    if (location.pathname.startsWith('/@'))
      stagger(document.querySelectorAll('#shell-body button, #shell-body .button, #shell-body .nav-controls li'), 30);
  };

  // capture: состояние лайка читаем до того, как сайт его поменяет
  document.addEventListener('click', e => {
    const el = e.target.closest?.('button, a, .button');
    if (!el) return;
    const down = !!el.querySelector('.jolticon-thumbs-down');
    const like = down || el.matches('.-like-button') || el.querySelector('.jolticon-thumbs-up, .jolticon-heart, .jolticon-heart-filled');
    if (like && !/primary/.test(el.className)) {
      const r = el.getBoundingClientRect();
      window.vj.play(down ? 'dislike' : 'like');
      if (window.vj.on('fx')) burst(r.left + r.width / 2, r.top + r.height / 2, down ? '👎' : el.querySelector('.jolticon-thumbs-up') ? '👍' : '❤️');
      el.animate([{ scale: 1 }, { scale: .75 }, { scale: 1.2 }, { scale: 1 }], { duration: 360 });
    }
    if (location.pathname.startsWith('/@') || el.closest('#shell-cbar'))
      el.animate([{ scale: 1 }, { scale: .8 }, { scale: 1.15 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
    if (el.closest('#shell-cbar')) {
      setTimeout(() => document.querySelectorAll('.shell-pane').forEach(pane => {
        pane.animate([{ opacity: 0, transform: 'translateX(-70px)' }, {}], { duration: 380, easing: spring });
        stagger(pane.querySelectorAll('a, button, h4, h5, li'), 16);
      }), 60);
    }
  }, true);

  // ── Мини-предпросмотр ссылок и людей ──
  const cache = new Map();
  const api = path => {
    if (!cache.has(path)) cache.set(path, fetch('/site-api' + path, { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(r => r.ok ? r.json() : null).then(j => j?.payload ?? null).catch(() => null)
      // ошибку не запоминаем, чтобы при следующем наведении спросить снова
      .then(p => { if (p === null) cache.delete(path); return p; }));
    return cache.get(path);
  };
  const picture = m => m?.mediaserver_url || m?.img_url;
  let card, timer, link;
  const textOf = node => node?.type === 'text' ? node.text
    : (node?.content || []).map(textOf).join('') + (node?.type === 'paragraph' ? '\n' : '');
  const lead = post => {
    try { return textOf(JSON.parse(post.lead_content)).trim(); } catch { return post.leadStr || ''; }
  };
  const ago = time => {
    const min = Math.max(1, Math.round((Date.now() - time) / 60000));
    return min < 60 ? min + ' мин назад' : min < 1440 ? Math.round(min / 60) + ' ч назад' : Math.round(min / 1440) + ' дн назад';
  };
  const hide = () => { clearTimeout(timer); card?.remove(); card = link = null; };

  const show = async a => {
    if (!window.vj.on('preview')) return;
    let url = new URL(a.href, location.href);
    if (url.pathname === '/redirect' && url.searchParams.get('url')) url = new URL(url.searchParams.get('url'));
    const local = url.hostname === 'gamejolt.com';
    const user = local && url.pathname.match(/^\/@([\w.-]+)\/?$/);
    const game = local && url.pathname.match(/^\/games\/[^/]+\/(\d+)\/?$/);
    let title = a.textContent.trim().slice(0, 80) || url.hostname;
    let sub = url.hostname + url.pathname.slice(0, 50);
    let avatar = a.querySelector('img')?.src, cover;
    if (user) {
      const u = (await api('/web/profile/@' + user[1]))?.user;
      title = u?.display_name || '@' + user[1];
      sub = '@' + user[1] + (u ? ` · подписчиков: ${u.follower_count ?? 0} · подписок: ${u.following_count ?? 0}` : '');
      avatar = u?.img_avatar || avatar;
      cover = picture(u?.header_media_item);
      try { const note = JSON.parse(localStorage.getItem('vj-notes'))?.[user[1].toLowerCase()]; if (note) sub += '\n📝 ' + note; } catch {}
    } else if (game) {
      const g = (await api('/web/discover/games/overview/' + game[1]))?.game;
      if (g) {
        title = g.title;
        sub = 'Игра от ' + (g.developer?.display_name || '?') + ` · подписчиков: ${g.follower_count ?? 0}`;
        cover = picture(g.header_media_item) || picture(g.thumbnail_media_item);
      }
    }
    const hash = local && url.pathname.match(/^\/p\/(?:.*-)?([a-z0-9]+)\/?$/i)?.[1];
    let post;
    if (hash) post = (await api('/web/posts/view/' + hash))?.post;
    if (post) {
      title = post.user?.display_name || post.user?.username;
      sub = '@' + post.user?.username;
      avatar = post.user?.img_avatar;
      cover = picture(post.media?.[0]);
    }
    if (link !== a || !a.isConnected) return;
    card = make('div', 'position:fixed;z-index:2147483645;width:min(270px,calc(100vw - 16px));overflow:hidden;pointer-events:none;border-radius:16px;border:1px solid var(--vj-accent);background:var(--vj-card);color:var(--vj-text);box-shadow:0 14px 40px #000b;font:13px sans-serif');
    if (cover) {
      const c = make('img', 'display:block;width:100%;height:80px;object-fit:cover');
      c.src = cover;
      card.append(c);
    }
    const body = make('div', 'display:flex;gap:10px;align-items:center;padding:12px');
    if (avatar) {
      const i = make('img', 'width:44px;height:44px;border-radius:50%;object-fit:cover');
      i.src = avatar;
      body.append(i);
    }
    const words = make('div', 'min-width:0;overflow-wrap:anywhere');
    words.append(make('div', 'font-weight:700;font-size:15px', title), make('div', 'opacity:.65;margin-top:3px;white-space:pre-wrap', sub));
    body.append(words);
    card.append(body);
    if (post) {
      card.style.width = 'min(340px, calc(100vw - 16px))';
      if (cover) { const c = card.querySelector('img'); c.style.height = '150px'; card.append(c); }
      const box = make('div', 'margin:0 12px 12px;padding:10px 12px;border-radius:10px;background:var(--vj-bg);font-size:15px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;max-height:130px;overflow:hidden', lead(post).slice(0, 280) || 'Пост без текста');
      body.after(make('div', 'padding:0 12px 8px;opacity:.65;font-size:12px', post.added_on ? ago(post.added_on) : ''), box);
    }
    document.body.append(card);
    const r = a.getBoundingClientRect(), h = card.offsetHeight;
    card.style.left = Math.max(8, Math.min(r.left, innerWidth - card.offsetWidth - 10)) + 'px';
    card.style.top = (r.bottom + h + 12 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
    card.animate([{ opacity: 0, transform: 'translateY(10px) scale(.9)' }, {}], { duration: 260, easing: spring });
  };

  document.addEventListener('mouseover', e => {
    const a = e.target.closest?.('a[href]');
    if (a === link) return;
    hide();
    if (!a || a.closest('#shell-top-nav') || /^(#|javascript:)/.test(a.getAttribute('href'))) return;
    link = a;
    timer = setTimeout(() => show(a), 450);
  });
  document.addEventListener('scroll', hide, true);
  document.addEventListener('mousedown', hide, true);

  let path = '';
  setInterval(() => {
    if (location.pathname === path) return;
    path = location.pathname;
    hide();
    setTimeout(profileButtons, 700);
  }, 250);
})();
