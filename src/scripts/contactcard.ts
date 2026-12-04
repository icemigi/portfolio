// Carte de visite (ContactCard.astro), essai d'après huyml.co : recto et verso côte à côte.
// « Contact » dans le menu ne change pas de page : les deux faces montent du bas de l'écran l'une après l'autre (0,9 s, courbe de
// sortie du site) et se posent chacune avec sa propre inclinaison (CSS --rest). Chaque face se prend à la souris ou au doigt
// (à partir de 3 px, pour qu'un clic reste un clic) et reste où on la lâche ; pendant qu'on la tient, elle penche dans le sens du
// geste puis se redresse en douceur. « (fermer) », Échap, un clic à côté ou un nouveau clic sur « Contact » les rangent.
// ⌘/Ctrl-clic sur « Contact » ouvre toujours la page. « Réduire les animations » : apparition et disparition sans trajet.
import { reduced, EASE_OUT } from './motion';

const OPEN_MS = 900, CLOSE_MS = 650, STAGGER = 90;
const EASE_IN = 'cubic-bezier(.5,0,.75,0)';
const SLOP = 3;           // distance avant de saisir une face (px)
const KEEP = 64;          // part d'une face toujours visible quand on la pose près d'un bord (px)
const LEAN = 8;           // inclinaison maximale pendant le geste (degrés, en plus de l'inclinaison de repos)

const sound = (s: string) => dispatchEvent(new CustomEvent('kk:sound', { detail: s }));
const stage = () => document.querySelector<HTMLElement>('[data-kcard]');
const sides = () => Array.from(stage()?.querySelectorAll<HTMLElement>('[data-kside]') ?? []);

// état de chaque face : décalage depuis sa place, inclinaison ajoutée (et sa cible), animation en cours
type Side = { x: number; y: number; t: number; to: number; raf: number; anim: Animation | null };
const state = new WeakMap<HTMLElement, Side>();
const st = (el: HTMLElement) => { let s = state.get(el); if (!s) state.set(el, (s = { x: 0, y: 0, t: 0, to: 0, raf: 0, anim: null })); return s; };
const place = (el: HTMLElement) => { const s = st(el); el.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${s.t}deg)`; };
// distance pour passer sous le bas de l'écran, depuis la place de la face
const below = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return innerHeight - (r.top - st(el).y) + 60; };

let open = false, back: HTMLElement | null = null;

// l'inclinaison ajoutée revient à zéro (ressort amorti), puis s'arrête
const settle = (el: HTMLElement) => {
  const s = st(el); cancelAnimationFrame(s.raf);
  const step = () => {
    s.to *= 0.92; s.t += (s.to - s.t) * 0.18; place(el);
    if (Math.abs(s.t) > 0.01 || Math.abs(s.to) > 0.01) s.raf = requestAnimationFrame(step);
    else { s.t = s.to = 0; place(el); }
  };
  s.raf = requestAnimationFrame(step);
};

function show(trigger?: HTMLElement | null) {
  const root = stage(); if (!root || open) return;
  open = true; back = trigger ?? (document.activeElement as HTMLElement | null);
  root.hidden = false;
  sound('open');
  sides().forEach((el, i) => {
    const s = st(el); s.anim?.cancel(); cancelAnimationFrame(s.raf);
    s.x = s.y = s.t = s.to = 0; place(el); el.style.zIndex = '';
    if (!reduced()) s.anim = el.animate(
      [{ transform: `translate(0px, ${below(el)}px) rotate(${i ? 5 : -5}deg)` }, { transform: 'translate(0px, 0px) rotate(0deg)' }],
      { duration: OPEN_MS, delay: i * STAGGER, easing: EASE_OUT, fill: 'backwards' },
    );
  });
  root.focus({ preventScroll: true });
}

function hide() {
  const root = stage(); if (!root || !open) return;
  open = false; sound('close');
  const list = sides();
  if (reduced()) root.hidden = true;
  else list.forEach((el, i) => {
    const s = st(el); s.anim?.cancel(); cancelAnimationFrame(s.raf);
    const a = (s.anim = el.animate(
      [{ transform: `translate(${s.x}px, ${s.y}px) rotate(${s.t}deg)` }, { transform: `translate(${s.x}px, ${below(el) + Math.max(0, s.y)}px) rotate(${s.t + (i ? 4 : -4)}deg)` }],
      { duration: CLOSE_MS, delay: (list.length - 1 - i) * STAGGER * .6, easing: EASE_IN, fill: 'forwards' },
    ));
    // la dernière face partie range la scène ; les faces lâchent leur animation (sinon la position finale, gardée, l'emporterait)
    if (i === 0) a.onfinish = () => { if (!open) { root.hidden = true; list.forEach((e) => { st(e).anim?.cancel(); st(e).anim = null; }); } };
  });
  if (root.contains(document.activeElement)) back?.focus({ preventScroll: true });
}

// « Contact » du menu : ouvre / range les cartes au lieu de naviguer (le routeur d'Astro ignore un clic déjà traité)
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('.site-header a[href]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (!/\/contact\/?$/.test(new URL(a.href, location.href).pathname) || !stage()) return;
  e.preventDefault();
  open ? hide() : show(a);
}, true);

// « (fermer) », ou un clic à côté des cartes (hors du menu, qui a son propre comportement)
document.addEventListener('click', (e) => {
  if (!open) return;
  const t = e.target as Element;
  if (t.closest?.('[data-kcard-close]')) { e.preventDefault(); hide(); return; }
  if (!t.closest?.('[data-kside], .site-header')) hide();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.preventDefault(); hide(); } });

// Prise en main : un pointeur, une face ; un geste qui a bougé n'est pas un clic (le lien sous le doigt ne part pas)
let id = -1, held: HTMLElement | null = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false, lx = 0, lt = 0;
document.addEventListener('pointerdown', (e) => {
  const el = (e.target as Element).closest?.<HTMLElement>('[data-kside]');
  if (!open || !el || e.button !== 0) return;
  const s = st(el);
  id = e.pointerId; held = el; sx = e.clientX; sy = e.clientY; ox = s.x; oy = s.y; moved = false; lx = e.clientX; lt = e.timeStamp;
});
document.addEventListener('pointermove', (e) => {
  const el = held; if (e.pointerId !== id || !el) return;
  const s = st(el), dx = e.clientX - sx, dy = e.clientY - sy;
  if (!moved) {
    if (Math.hypot(dx, dy) < SLOP) return;
    moved = true; el.setPointerCapture(id); el.classList.add('drag'); s.anim?.cancel(); s.anim = null;
    // la face prise passe devant l'autre
    sides().forEach((o) => { o.style.zIndex = o === el ? '2' : '1'; });
    getSelection()?.removeAllRanges(); sound('pick');
  }
  // la face ne quitte jamais tout à fait l'écran
  const r = el.getBoundingClientRect(), left0 = r.left - s.x, top0 = r.top - s.y;
  s.x = Math.max(KEEP - left0 - r.width, Math.min(innerWidth - KEEP - left0, ox + dx));
  s.y = Math.max(KEEP - top0 - r.height, Math.min(innerHeight - KEEP - top0, oy + dy));
  // elle penche selon la vitesse horizontale du geste
  const v = (e.clientX - lx) / Math.max(1, e.timeStamp - lt); lx = e.clientX; lt = e.timeStamp;
  if (!reduced()) { s.to = Math.max(-LEAN, Math.min(LEAN, v * 6)); settle(el); } else place(el);
});
const release = (e: PointerEvent) => {
  const el = held; if (e.pointerId !== id || !el) return;
  id = -1; held = null; el.classList.remove('drag');
  if (moved) {
    sound('drop');
    // le clic qui suit ce relâché appartient au geste, pas au lien (ni à la scène, qui rangerait les cartes)
    const eat = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => { removeEventListener('click', eat, true); moved = false; }, 0);
  }
};
document.addEventListener('pointerup', release);
document.addEventListener('pointercancel', release);

// changement de page : la nouvelle page arrive avec ses cartes rangées
document.addEventListener('astro:after-swap', () => { open = false; id = -1; held = null; });
addEventListener('resize', () => { if (open) sides().forEach((el) => { const s = st(el); s.x = s.y = 0; place(el); }); });
