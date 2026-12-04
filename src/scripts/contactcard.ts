// Carte de visite (ContactCard.astro), essai d'après huyml.co.
// « Contact » dans le menu ne change pas de page : la carte monte du bas de l'écran (0,9 s, courbe de sortie du site) et se pose
// inclinée de −2°. Elle se prend à la souris ou au doigt (à partir de 3 px, pour qu'un clic reste un clic) et reste où on la
// lâche ; pendant qu'on la tient, elle penche dans le sens du geste puis se redresse en douceur. « (fermer) », Échap ou un
// nouveau clic sur « Contact » la renvoie en bas. ⌘/Ctrl-clic sur « Contact » ouvre toujours la page.
// « Réduire les animations » : la carte apparaît et disparaît sans trajet.
import { reduced, EASE_OUT } from './motion';

const REST = -2;          // inclinaison au repos (degrés)
const OPEN_MS = 900, CLOSE_MS = 650;
const EASE_IN = 'cubic-bezier(.5,0,.75,0)';
const SLOP = 3;           // distance avant de saisir la carte (px)
const KEEP = 64;          // part de la carte toujours visible quand on la pose près d'un bord (px)

const sound = (s: string) => dispatchEvent(new CustomEvent('kk:sound', { detail: s }));
const card = () => document.querySelector<HTMLElement>('[data-kcard]');

let open = false, x = 0, y = 0, tilt = REST, tiltTo = REST, raf = 0, anim: Animation | null = null, back: HTMLElement | null = null;

const place = (el: HTMLElement) => { el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`; };
// hors champ, sous le bas de l'écran
const below = (el: HTMLElement) => innerHeight / 2 + el.offsetHeight / 2 + 60;

// l'inclinaison rejoint sa cible à chaque image (ressort amorti), puis s'arrête
const settle = () => {
  cancelAnimationFrame(raf);
  const step = () => {
    const el = card(); if (!el) return;
    tiltTo += (REST - tiltTo) * 0.08;
    tilt += (tiltTo - tilt) * 0.18;
    place(el);
    if (Math.abs(tilt - REST) > 0.01 || Math.abs(tiltTo - REST) > 0.01) raf = requestAnimationFrame(step);
    else { tilt = tiltTo = REST; place(el); }
  };
  raf = requestAnimationFrame(step);
};

function show(trigger?: HTMLElement | null) {
  const el = card(); if (!el || open) return;
  open = true; back = trigger ?? (document.activeElement as HTMLElement | null);
  x = 0; y = 0; tilt = tiltTo = REST;
  anim?.cancel(); el.hidden = false;
  sound('open');
  if (!reduced()) {
    anim = el.animate(
      [{ transform: `translate(0px, ${below(el)}px) rotate(${REST - 4}deg)` }, { transform: `translate(0px, 0px) rotate(${REST}deg)` }],
      { duration: OPEN_MS, easing: EASE_OUT },
    );
  }
  place(el);
  el.focus({ preventScroll: true });
}

function hide() {
  const el = card(); if (!el || !open) return;
  open = false; cancelAnimationFrame(raf);
  sound('close');
  // la carte rangée lâche son animation (sinon sa position finale, gardée, l'emporterait à la prochaine ouverture)
  const done = () => { el.hidden = true; anim?.cancel(); anim = null; };
  if (reduced()) done();
  else {
    anim?.cancel();
    anim = el.animate(
      [{ transform: `translate(${x}px, ${y}px) rotate(${tilt}deg)` }, { transform: `translate(${x}px, ${y + below(el) + Math.max(0, -y)}px) rotate(${tilt + 3}deg)` }],
      { duration: CLOSE_MS, easing: EASE_IN, fill: 'forwards' },
    );
    anim.onfinish = done;
  }
  if (el.contains(document.activeElement)) back?.focus({ preventScroll: true });
}

// « Contact » du menu : ouvre / referme la carte au lieu de naviguer (le routeur d'Astro ignore un clic déjà traité)
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('.site-header a[href]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (!/\/contact\/?$/.test(new URL(a.href, location.href).pathname) || !card()) return;
  e.preventDefault();
  open ? hide() : show(a);
}, true);

document.addEventListener('click', (e) => { if ((e.target as Element).closest?.('[data-kcard-close]')) { e.preventDefault(); hide(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.preventDefault(); hide(); } });

// Prise en main : pointeur unique, capture sur la carte ; un geste qui a bougé n'est pas un clic (le lien sous le doigt ne part pas)
let id = -1, sx = 0, sy = 0, ox = 0, oy = 0, moved = false, lx = 0, lt = 0;
document.addEventListener('pointerdown', (e) => {
  const el = card();
  if (!open || !el || e.button !== 0 || !el.contains(e.target as Node) || (e.target as Element).closest('[data-kcard-close]')) return;
  id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = x; oy = y; moved = false; lx = e.clientX; lt = e.timeStamp;
});
document.addEventListener('pointermove', (e) => {
  const el = card(); if (e.pointerId !== id || !el) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (!moved) {
    if (Math.hypot(dx, dy) < SLOP) return;
    moved = true; el.setPointerCapture(id); el.classList.add('drag'); anim?.cancel(); anim = null;
    getSelection()?.removeAllRanges(); sound('pick');
  }
  // la carte ne quitte jamais tout à fait l'écran
  const w = el.offsetWidth, h = el.offsetHeight;
  const mx = innerWidth / 2 + w / 2 - KEEP, my = innerHeight / 2 + h / 2 - KEEP;
  x = Math.max(-mx, Math.min(mx, ox + dx)); y = Math.max(-my, Math.min(my, oy + dy));
  // elle penche selon la vitesse horizontale du geste (jusqu'à 8°)
  const v = (e.clientX - lx) / Math.max(1, e.timeStamp - lt); lx = e.clientX; lt = e.timeStamp;
  if (!reduced()) { tiltTo = Math.max(REST - 8, Math.min(REST + 8, REST + v * 6)); settle(); } else place(el);
});
const release = (e: PointerEvent) => {
  const el = card(); if (e.pointerId !== id || !el) return;
  id = -1; el.classList.remove('drag');
  if (moved) {
    sound('drop');
    // le clic qui suit ce relâché appartient au geste, pas au lien
    const eat = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => { removeEventListener('click', eat, true); moved = false; }, 0);
  }
};
document.addEventListener('pointerup', release);
document.addEventListener('pointercancel', release);

// changement de page : la nouvelle page arrive avec sa carte rangée
document.addEventListener('astro:after-swap', () => { open = false; anim = null; cancelAnimationFrame(raf); id = -1; });
addEventListener('resize', () => { const el = card(); if (open && el) { x = 0; y = 0; place(el); } });
