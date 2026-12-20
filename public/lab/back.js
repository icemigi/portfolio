// Commun aux pièces autonomes du Lab :
// 1. le mode jour / nuit du site (localStorage kk-theme, sinon le réglage du système), suivi en direct :
//    <html data-theme="nuit|jour">, window.kkNight, et l'événement kk:theme pour les pièces qui dessinent elles-mêmes ;
// 2. la flèche « ← lab » (pas dans un cadre : la salle du Lab a déjà la sienne ; pas si la page a la sienne, data-own-back).
(() => {
  const night = () => { try { const t = localStorage.getItem('kk-theme'); if (t) return t === 'nuit'; } catch { /* */ } return matchMedia('(prefers-color-scheme: dark)').matches; };
  let a = null;
  // couleur du lien : d'après le fond réel de la pièce (certaines sont toujours sombres), sinon le mode jour / nuit
  const lum = (c) => { const m = String(c).match(/\d+(\.\d+)?/g); return m && (m[3] === undefined || +m[3] > 0.5) ? 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2] : null; };
  const darkBg = () => {
    // ce qu'il y a vraiment derrière le lien : la première couleur de fond opaque, ou le pixel d'un canevas
    const pts = a ? document.elementsFromPoint(40, 24).filter((el) => el !== a) : [];
    for (const el of pts) {
      if (el.tagName === 'CANVAS') { try { const d = el.getContext('2d')?.getImageData(Math.round(40 * el.width / el.clientWidth), Math.round(24 * el.height / el.clientHeight), 1, 1).data; if (d && d[3] > 128) return 0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2] < 128; } catch { /* */ } return true; }
      for (let e = el; e; e = e.parentElement) { const l = lum(getComputedStyle(e).backgroundColor); if (l != null) return l < 128; }
    }
    // rien d'opaque sous le lien (fond dessiné dans un canevas ignoré par le pointeur) : le texte clair de la page trahit un fond sombre
    const t = document.body && lum(getComputedStyle(document.body).color);
    return t != null ? t > 140 : window.kkNight;
  };
  const paint = () => { if (!a) return; a.dataset.dark = darkBg() ? '1' : ''; a.style.color = a.dataset.dark ? 'rgba(236,229,216,.62)' : 'rgba(17,17,17,.6)'; };
  const apply = () => { const n = night(); window.kkNight = n; document.documentElement.dataset.theme = n ? 'nuit' : 'jour'; paint(); dispatchEvent(new CustomEvent('kk:theme', { detail: { night: n } })); };
  apply();
  addEventListener('storage', (e) => { if (e.key === 'kk-theme' || e.key === null) apply(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);

  // aide de premier lancement : <html data-intro="…">, montrée une fois par pièce, effacée au premier geste ;
  // au doigt, data-intro-touch si la pièce en a une (on touche, on ne clique pas, et il n'y a ni clavier ni touche Maj)
  // (pas dans un cadre : la pièce y est montrée sans qu'on puisse la toucher — écrans du Lab)
  const ds = document.documentElement.dataset, intro = window.top === window && ((matchMedia('(pointer: coarse)').matches && ds.introTouch) || ds.intro), ik = 'kk-intro:' + location.pathname;
  let seen = false; try { seen = localStorage.getItem(ik) === '1'; } catch { /* */ }
  if (intro && !seen) {
    const box = document.createElement('p'); box.className = 'kk-intro'; box.textContent = intro;
    const gone = () => { box.classList.add('out'); setTimeout(() => box.remove(), 600); try { localStorage.setItem(ik, '1'); } catch { /* */ } ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => removeEventListener(t, gone, true)); };
    (document.body ? Promise.resolve() : new Promise((r) => addEventListener('DOMContentLoaded', r))).then(() => { document.body.appendChild(box); setTimeout(() => ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => addEventListener(t, gone, { capture: true, passive: true })), 400); });
  }

  document.documentElement.classList.toggle('in-frame', window.top !== window);
  if (window.top !== window || document.querySelector('[data-own-back]')) return;
  const lang = new URLSearchParams(location.search).get('lang') || (/^fr/i.test(document.documentElement.lang || navigator.language) ? 'fr' : 'en');
  a = document.createElement('a');
  a.href = `/${lang}/work/`; a.textContent = lang === 'fr' ? '← projets' : '← work'; a.setAttribute('aria-label', lang === 'fr' ? 'Retour aux projets' : 'Back to work');
  a.style.cssText = 'position:fixed;left:16px;top:16px;z-index:2147483647;padding:4px 0;font:500 12px/1 Geist,"Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;background:none;text-decoration:none;transition:color .2s';
  paint();
  a.onmouseenter = () => (a.style.color = a.dataset.dark ? '#ece5d8' : '#111'); a.onmouseleave = paint;
  (document.body ? Promise.resolve() : new Promise((r) => addEventListener('DOMContentLoaded', r))).then(() => { document.body.appendChild(a); paint(); setTimeout(paint, 600); });
})();
