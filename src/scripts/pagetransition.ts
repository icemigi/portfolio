// Transition entre pages (essai) : la mécanique de huyml.co, épurée et plus rapide (04/12 : « trop lente », orange, texte
// entre parenthèses en blanc).
// Départ : un panneau orange (l'accent du site) monte du bas et couvre l'écran (0,45 s) ; la page suivante se charge pendant
// ce temps (le chargement attend que le panneau soit en place).
// Arrivée : le nom de la page, en grand, entre parenthèses, en blanc au centre, apparaît (0,2 s) et tient un instant ; puis le
// panneau se replie vers le bas (0,55 s, scaleY, origine en bas) et le nom se découpe du haut vers le bas au même rythme.
// Les apparitions de la page ont commencé dessous.
// Il joue aussi quand on clique sur la page où l'on est déjà (elle se recharge derrière le panneau).
// Pas de panneau pour le voyage du titre « projet suivant », le changement de langue, la page redessinée au passage du seuil
// téléphone, l'historique (retour / avance) ni avec « Réduire les animations ».
import { reduced } from './motion';

const OUT_MS = 450, TEXT_MS = 200, HOLD_MS = 150, IN_MS = 550;
const OUT_EASE = 'cubic-bezier(.42,0,.1,1)', IN_EASE = 'cubic-bezier(.9,0,.58,1)'; // courbes de huyml

type Prep = Event & { to: URL; from: URL; navigationType: string; info?: { lang?: unknown; keep?: unknown; next?: unknown }; sourceElement?: Element; loader: () => Promise<void> };

let root: HTMLElement | null = null, covering = false, text = '';

// le panneau vit dans le calque persistant (Base.astro, .kk-layer) : il traverse l'échange de page
const make = () => {
  const layer = document.querySelector<HTMLElement>('[data-layer]') ?? document.body;
  root = document.createElement('div');
  root.className = 'pt';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="pt-p"></div><div class="pt-l par"></div>';
  layer.appendChild(root);
  return root;
};

// nom de la page d'arrivée : la rubrique du menu qui y mène, sinon le texte du lien cliqué, sinon le chemin
const label = (ev: Prep) => {
  const path = ev.to.pathname;
  const clean = (a: Element) => { const c = a.cloneNode(true) as Element; c.querySelectorAll('.nn, .count, .sr, .ac, .wip, .n, .d, .y').forEach((x) => x.remove()); return (c.textContent || '').replace(/\s+/g, ' ').trim(); };
  const nav = document.querySelector<HTMLAnchorElement>(`.site-header nav a[href="${path}"]`);
  if (nav) return clean(nav);
  if (/^\/(fr|en)\/?$/.test(path)) return 'kerningkastle';
  const a = ev.sourceElement?.closest('a');
  const t = a ? clean(a) : '';
  return (t && t.length < 40 ? t : path.split('/').filter(Boolean).pop()?.replace(/-/g, ' ')) || '';
};

document.addEventListener('astro:before-preparation', (e) => {
  const ev = e as Prep;
  covering = false;
  if (reduced() || ev.navigationType === 'traverse' || ev.info?.lang || ev.info?.keep || ev.info?.next) return;
  const r = root ?? make(), p = r.querySelector<HTMLElement>('.pt-p')!, l = r.querySelector<HTMLElement>('.pt-l')!;
  r.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  text = label(ev); l.textContent = text; l.style.opacity = '0';
  r.classList.add('on');
  covering = true;
  const up = p.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: OUT_MS, easing: OUT_EASE, fill: 'forwards' });
  const load = ev.loader;
  ev.loader = async () => { await Promise.all([load(), up.finished.catch(() => {})]); };
});

document.addEventListener('astro:page-load', () => {
  if (!covering || !root) return;
  covering = false;
  const r = root, p = r.querySelector<HTMLElement>('.pt-p')!, l = r.querySelector<HTMLElement>('.pt-l')!;
  p.getAnimations().forEach((a) => a.cancel());
  p.style.transform = 'none';
  l.style.opacity = '';
  // le nom apparaît, tient, puis panneau et nom partent ensemble vers le bas
  l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TEXT_MS, easing: 'linear', fill: 'both' });
  const at = TEXT_MS + HOLD_MS;
  const fold = p.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: IN_MS, delay: at, easing: IN_EASE, fill: 'forwards' });
  l.animate([{ clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(100% 0% 0% 0%)' }], { duration: IN_MS, delay: at, easing: IN_EASE, fill: 'forwards' });
  fold.finished.then(() => { if (!covering) { r.classList.remove('on'); r.getAnimations({ subtree: true }).forEach((a) => a.cancel()); p.style.transform = ''; } }).catch(() => {});
});
