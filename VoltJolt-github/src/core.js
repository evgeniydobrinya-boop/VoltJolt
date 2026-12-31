(() => {
  if (location.hostname !== 'gamejolt.com') return;
  const DEF = { anim: true, snow: true, fx: true, splash: true, preview: true, sound: true, vol: .4 };
  let set = DEF;
  try { set = { ...DEF, ...JSON.parse(localStorage.getItem('vj-set')) }; } catch {}
  const mark = () => {
    document.documentElement?.classList.toggle('vj-noanim', !set.anim);
    document.documentElement?.classList.toggle('vj-nosnow', !set.snow);
  };
  let audio;
  // частоты нот и длина каждой
  const SOUNDS = { tap: [[520], .05], like: [[660, 880, 1320], .09], dislike: [[300, 190], .14], msg: [[740, 990], .08], notify: [[880, 1320], .14], open: [[330, 495], .05] };
  window.vj = {
    sections: [],
    on: k => set[k],
    set(k, v) { set[k] = v; localStorage.setItem('vj-set', JSON.stringify(set)); mark(); },
    play(name) {
      if (!set.sound || !set.vol) return;
      audio ||= new AudioContext();
      audio.resume();
      const [notes, len] = SOUNDS[name];
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * len;
        o.frequency.value = f;
        g.gain.setValueAtTime(set.vol * .3, t);
        g.gain.exponentialRampToValueAtTime(.001, t + len * 1.8);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + len * 2);
      });
    },
  };
  // эффекты выключены: все анимации сразу в конец
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = animate.apply(this, args);
    if (!set.anim) { try { a.finish(); } catch { a.cancel(); } }
    return a;
  };
  mark();
  addEventListener('DOMContentLoaded', mark);

  // волна и пружинка на любой кнопке
  addEventListener('pointerdown', e => {
    const el = e.target.closest?.('button, .button, a[href], [role="button"], label, summary');
    if (!el) return;
    window.vj.play(el.closest('#shell-cbar') ? 'open' : 'tap');
    if (!set.anim) return;
    el.animate([{ scale: 1 }, { scale: .9 }, { scale: 1.06 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
    const dot = document.createElement('div');
    dot.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;background:var(--vj-accent);pointer-events:none;z-index:2147483640`;
    document.body.append(dot);
    dot.animate([{ scale: .2, opacity: .55 }, { scale: 2.2, opacity: 0 }], { duration: 450, easing: 'ease-out' }).finished.then(() => dot.remove());
  }, true);
})();
