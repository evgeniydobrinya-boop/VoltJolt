(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const add = () => {
    const s = document.createElement('style');
    s.textContent = window.__vjCss;
    document.head.appendChild(s);
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', add) : add();
})();
