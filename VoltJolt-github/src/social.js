(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const ease = 'cubic-bezier(.2,.9,.25,1.15)';
  const anim = (el, from, ms, delay = 0, easing = ease) =>
    !calm.matches && el.animate([from, {}], { duration: ms, delay, easing, fill: 'backwards' });

  // что как появляется: селектор, откуда, длительность
  const RULES = [
    ['.shell-pane', { opacity: 0, transform: 'translateX(-60px)' }, 380],
    ['.modal-content', { opacity: 0, transform: 'translateY(70px) scale(.95)' }, 400],
    ['.modal .content-viewer', { opacity: 0, transform: 'translateX(-30px)' }, 350],
    ['.shell-pane a', { opacity: 0, transform: 'translateX(-24px)' }, 300],
  ];
  let chatSince = 0;
  const appeared = nodes => {
    for (const [selector, from, ms] of RULES) {
      const found = [];
      for (const n of nodes) {
        if (n.matches(selector)) found.push(n);
        found.push(...n.querySelectorAll(selector));
      }
      found.forEach((el, i) => anim(el, from, ms, Math.min(i * 35, 420)));
    }
    const has = selector => nodes.flatMap(n => [...(n.matches(selector) ? [n] : []), ...n.querySelectorAll(selector)]);
    if (has('.chat-window-output').length) chatSince = Date.now();
    const messages = has('.chat-window-output-item');
    // эффект печати для новых сообщений в уже открытом чате
    if (Date.now() - chatSince > 2000 && messages.length < 4) {
      setTimeout(() => { if (messages.some(m => !m.classList.contains('vj-mine'))) window.vj.play('msg'); }, 100);
      messages.forEach(el => {
        const text = el.querySelector('.content-viewer');
        if (text) anim(text, { clipPath: 'inset(0 100% 0 0)' }, 900, 100, 'steps(36)');
      });
    }
  };

  // цитаты: первая строка вида «Имя написал: «текст»»
  const QUOTE = /^(?:Кто-то|[\w.-]+) написал: «[^\n]*»$/;
  const markQuotes = () => document.querySelectorAll('.content-viewer p:not([data-vj])').forEach(p => {
    if (!p.textContent) return;
    p.dataset.vj = 1;
    const line = [];
    let stop;
    for (const n of p.childNodes) {
      if (n.nodeName === 'BR') { stop = n; break; }
      const i = n.nodeType === 3 ? n.data.indexOf('\n') : -1;
      if (i >= 0) { n.splitText(i); line.push(n); break; }
      line.push(n);
    }
    if (!QUOTE.test(line.map(n => n.textContent).join('').trim())) return;
    const span = document.createElement('span');
    span.className = 'vj-quote';
    line[0].before(span);
    span.append(...line);
    stop?.classList.add('vj-br');
  });

  // ник автора по подписи сообщения (без времени)
  const nickOf = by => {
    const own = by.querySelector('.-username')?.textContent;
    const walker = document.createTreeWalker(by, NodeFilter.SHOW_TEXT);
    let found = own;
    while (!found && walker.nextNode()) if (walker.currentNode.data.trim().startsWith('@')) found = walker.currentNode.data;
    return (found || by.textContent).match(/@([\w.-]+?)(?=\s|\d{1,2}:\d{2}|$)/)?.[1];
  };
  // у сообщений подряд подпись только у первого
  const authors = () => {
    const map = new Map();
    let list, who;
    document.querySelectorAll('.chat-window-output-item').forEach(item => {
      const output = item.closest('.chat-window-output');
      if (output !== list) { list = output; who = undefined; }
      const by = item.querySelector('.-item-byline');
      if (by) who = nickOf(by);
      map.set(item, who);
    });
    return map;
  };
  const alignMine = () => {
    const me = localStorage.getItem('vj-user')?.toLowerCase();
    authors().forEach((who, item) => item.classList.toggle('vj-mine', !!me && who?.toLowerCase() === me));
  };

  const authorOf = viewer => {
    const item = viewer.closest('.chat-window-output-item');
    if (item) return authors().get(item) || 'Кто-то';
    for (let node = viewer.parentElement; node; node = node.parentElement) {
      for (const a of node.querySelectorAll('a[href*="/@"]')) {
        if (!a.closest('.content-viewer')) return a.getAttribute('href').split('/@')[1].split(/[/?#]/)[0];
      }
    }
    return 'Кто-то';
  };

  const toast = text => {
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;translate:-50% 0;z-index:2147483647;padding:10px 16px;border-radius:12px;background:var(--vj-accent);color:#120c22;font-weight:700';
    document.body.append(t);
    anim(t, { opacity: 0, transform: 'translateY(30px)' }, 250);
    setTimeout(() => t.remove(), 3500);
  };

  const reply = viewer => {
    const copy = viewer.cloneNode(true);
    copy.querySelectorAll('.vj-quote').forEach(q => q.remove());
    const text = copy.textContent.trim().replace(/\s+/g, ' ');
    const quote = authorOf(viewer) + ' написал: «' + (text.length > 90 ? text.slice(0, 90) + '…' : text || 'вложение') + '»';
    let editor;
    for (let n = viewer.parentElement; n && !editor; n = n.parentElement) {
      editor = [...n.querySelectorAll('.content-editor [contenteditable="true"]')].find(e => e.offsetParent);
    }
    if (!editor) {
      navigator.clipboard.writeText(quote + '\n');
      return toast('Открой поле ответа и нажми Ctrl+V');
    }
    editor.focus();
    document.execCommand('insertText', false, quote);
    document.execCommand('insertParagraph');
  };

  const start = () => {
    const button = document.createElement('button');
    button.title = 'Ответить';
    button.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7 4 12l5 5M4 12h9c4 0 7 2 7 7"/></svg>';
    button.style.cssText = 'display:none;position:fixed;z-index:99998;width:32px;height:32px;padding:0;place-items:center;border:1px solid var(--vj-accent);border-radius:50%!important;background:var(--vj-card);color:var(--vj-accent);box-shadow:0 4px 14px #0008;cursor:pointer';
    document.body.append(button);
    let target, home, leave;
    const away = () => { button.style.display = 'none'; clearTimeout(leave); leave = 0; };
    document.addEventListener('mousemove', e => {
      if (button.style.display === 'none') return;
      if (e.target === button || button.contains(e.target) || home?.contains(e.target)) { clearTimeout(leave); leave = 0; }
      else leave ||= setTimeout(away, 500);
    });
    document.addEventListener('click', e => { if (!button.contains(e.target)) away(); }, true);
    setInterval(() => { if (!target?.isConnected || !target.offsetParent) away(); }, 200);
    button.onclick = () => { if (target?.isConnected) reply(target); button.style.display = 'none'; };
    document.addEventListener('mouseover', e => {
      if (button.contains(e.target)) return;
      const viewer = e.target.closest?.('.content-viewer');
      if (!viewer || viewer.closest('.post-card, .content-editor')) return;
      // только чат и комменты, не статьи
      if (!viewer.closest('.chat-window-output-item, .comment-widget, .message-thread-item')) return;
      target = viewer;
      const item = viewer.closest('.chat-window-output-item');
      const box = item ? viewer.closest('.-item-decorator') || viewer : viewer.closest('.message-thread-item') || viewer;
      const r = box.getBoundingClientRect();
      // в чате рядом с пузырём, в комментах внутри блока
      const x = !item ? r.right - 76 : item.classList.contains('vj-mine') ? r.left - 42 : r.right + 46;
      home = item || box;
      const wasHidden = button.style.display === 'none';
      button.style.display = 'grid';
      button.style.left = Math.max(8, Math.min(x, innerWidth - 44)) + 'px';
      button.style.top = Math.max(8, r.top) + 'px';
      if (wasHidden) button.animate([{ opacity: 0, transform: 'scale(.3) rotate(-60deg)' }, {}], { duration: 260, easing: 'cubic-bezier(.2,.9,.25,1.4)' });
    });
    document.addEventListener('scroll', () => button.style.display = 'none', true);

    let queue = [];
    new MutationObserver(list => {
      const fresh = list.flatMap(m => [...m.addedNodes]).filter(n => n.nodeType === 1);
      if (!fresh.length) return;
      if (!queue.length) queueMicrotask(() => { appeared(queue.filter(n => n.isConnected)); queue = []; markQuotes(); alignMine(); });
      queue.push(...fresh);
    }).observe(document.body, { childList: true, subtree: true });

    // переходы: главная, магазин, вкладки профиля
    let path = location.pathname;
    setInterval(() => {
      markQuotes();
      alignMine();
      if (location.pathname === path) return;
      path = location.pathname;
      button.style.display = 'none';
      const body = document.getElementById('shell-body');
      if (body) anim(body, { opacity: 0, transform: 'translateY(30px)' }, 420, 0, 'ease-out');
    }, 200);
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
