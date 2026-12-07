// Point d'entrée unique du site. Le document n'est chargé qu'une fois (navigation sans rechargement, page.ts) :
//  - services globaux, installés une fois : chargement d'entrée, changement de langue, thème, titre d'onglet, copie de
//    l'adresse e-mail, mesure d'audience ;
//  - socle de chaque page, monté à chaque arrivée : liaisons typographiques, boutons, apparitions, sections ;
//  - scripts des pages et des composants (views/), tous inscrits ici dès le départ : une page vue pour la première fois
//    se monte au même instant que les autres, avant son premier affichage.
import './smooth';
import './loader';
import './langswap';
import './pagetransition';
import { onPage, start } from './page';
import { initScreens } from './screens';
import { reduced, resetMotion } from './motion';
import { initWords } from './words';
import { initSpeed } from './speed';
import { initTie } from './tie';
import { navigate } from 'astro:transitions/client';
import { PHONE } from './smooth';
import { screens } from './screens';
import './views';

const root = document.documentElement;

// ---------- services globaux ----------

// Échange de page : le <html> reprend les attributs de la nouvelle page (Astro) ; l'état propre à la visite est reporté
// (JavaScript actif, chargement d'entrée déjà vu, page intégrée au Lab, thème, mode dev).
// Le chargement d'entrée n'appartient qu'au premier affichage du document : il est retiré des pages suivantes.
document.addEventListener('astro:before-swap', (e) => {
  const next = (e as Event & { newDocument: Document }).newDocument, nr = next.documentElement;
  ['js', 'ld-skip', 'embed'].forEach((c) => root.classList.contains(c) && nr.classList.add(c));
  for (const k of ['theme', 'dev'] as const) if (root.dataset[k] !== undefined) nr.dataset[k] = root.dataset[k];
  next.querySelector('[data-ld]')?.remove();
});
// fin de navigation : page vue comptée (GoatCounter, sans cookie)
let firstLoad = true;
document.addEventListener('astro:page-load', () => {
  if (firstLoad) { firstLoad = false; return; }
  (window as unknown as { goatcounter?: { count?: (o: object) => void } }).goatcounter?.count?.({ path: location.pathname + location.search, title: document.title });
});

// Seuil téléphone franchi (rotation, fenêtre redimensionnée) : épinglages, découpes et mises en page dépendent du mode ; la page
// est redessinée par le routeur, à la même section, sans panneau ni rechargement (pas dans une fenêtre du Lab, qui perdrait la
// pièce ouverte).
if (!root.classList.contains('embed')) matchMedia(PHONE).addEventListener('change', () => {
  navigate(location.href, { history: 'replace', info: { keep: { screen: screens()?.current() ?? 0 } } });
});

// Adresse e-mail : sur ordinateur, un clic la copie (« (copié) » à côté) au lieu d'ouvrir une messagerie qui n'est souvent
// pas configurée ; ⌘/Ctrl-clic et téléphone gardent le lien mailto.
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="mailto:"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !matchMedia('(hover: hover) and (pointer: fine)').matches || !navigator.clipboard) return;
  e.preventDefault();
  navigator.clipboard.writeText(a.href.slice(7)).then(() => {
    a.dataset.copied = root.lang === 'fr' ? '(copié)' : '(copied)';
    
    clearTimeout(Number(a.dataset.ct)); a.dataset.ct = String(setTimeout(() => { delete a.dataset.copied; }, 1500));
  }, () => { location.href = a.href; });
});

// Mode nuit : le bouton lune bascule jour / nuit, le choix est mémorisé ; fondu des couleurs le temps de la bascule
const themeSync = () => document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(root.dataset.theme === 'nuit')));
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('[data-theme-toggle]')) return;
  root.classList.add('theme-fade');
  if (root.dataset.theme === 'nuit') delete root.dataset.theme; else root.dataset.theme = 'nuit';
  try { localStorage.setItem('kk-theme', root.dataset.theme === 'nuit' ? 'nuit' : 'jour'); } catch { /* stockage indisponible */ }
  themeSync(); setTimeout(() => root.classList.remove('theme-fade'), 600);
});

// Onglet quitté : son titre devient « (reviens) kerningkastle » ; au retour, il se réécrit en mélangé jusqu'au vrai titre
// (même écriture que le grand titre). Les minuteurs d'un onglet caché sont ralentis par le navigateur : on n'anime qu'au retour.
{
  const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&?!@#%*+=/§¶';
  let timer = 0, base = document.title;
  document.addEventListener('astro:after-swap', () => { clearTimeout(timer); base = document.title; });
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (document.hidden) { base = document.title; document.title = `(${root.lang === 'fr' ? 'reviens' : 'come back'}) kerningkastle`; return; }
    if (reduced()) { document.title = base; return; }
    const t0 = performance.now(), D = 700;
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / D), fixed = Math.floor(u * base.length);
      document.title = base.slice(0, fixed) + [...base.slice(fixed)].map((c) => (c === ' ' ? ' ' : POOL[(Math.random() * POOL.length) | 0])).join('');
      if (u < 1) timer = window.setTimeout(step, 45); else document.title = base;
    };
    step();
  });
}

// ---------- socle de chaque page (monté avant les pages, qui s'en servent) ----------
onPage(null, (ctx) => {
  ctx.cleanup(resetMotion);
  themeSync();
  // petits mots liés au suivant (pas de « Le » seul en fin de ligne) : avant toute découpe du texte en lettres
  initTie();
  // Boutons « (mot) + » : le signe devient un élément à part (il tourne au survol, le + devient × en fermant)
  document.querySelectorAll<HTMLElement>('.bp:not(.d)').forEach((b) => {
    const label = b.textContent || '';
    b.innerHTML = `<span class="bl"></span>${b.classList.contains('ba') ? '' : '<i class="sg" aria-hidden="true">+</i>'}`;
    b.querySelector('.bl')!.textContent = label;
    b.classList.add('d');
  });
  // Images de contenu : en fondu une fois chargées (pas celles que d'autres scripts gèrent : archive en WebGL, objets de
  // « Ce que j'aime », portrait, fanions, visionneuse)
  if (!reduced()) document.querySelectorAll<HTMLImageElement>('main img').forEach((im) => {
    if (im.complete && im.naturalWidth) return;
    if (im.closest('[data-band], [data-likes], .p3d, [data-fanions], [data-lb], .ld')) return;
    im.classList.add('img-wait');
    const done = () => { im.classList.add('img-in'); im.classList.remove('img-wait'); };
    im.addEventListener('load', done, { once: true, signal: ctx.signal }); im.addEventListener('error', done, { once: true, signal: ctx.signal });
  });
  // Grands textes (.t56) : découpés en mots, qui passent du gris à l'encre au défilement (comme les services de l'accueil).
  initWords(ctx);
  // Profondeur au défilement (data-speed, data-speed-in) : un seul système pour tout le site
  initSpeed(ctx);

  // Pages en écrans : écran d'ouverture choisi et préparé au montage (avant le premier affichage), puis son apparition —
  // après le chargement d'entrée au premier affichage du document ; aussitôt en navigation. Arrivée par « Projet suivant » :
  // l'étude gère elle-même son apparition ; changement de langue : la page s'ouvre telle quelle.
  const host = document.querySelector<HTMLElement>('[data-screens]');
  if (!host) { root.classList.remove('rv-pre'); return; }
  const api = initScreens(host, ctx);
  if (api.count < 2) document.querySelectorAll('[data-go="0"]').forEach((a) => a.remove());
  if (ctx.info.next) { root.classList.remove('rv-pre'); return; }
  if (ctx.first) window.kkReady!.then(() => { if (!ctx.signal.aborted) api.start(); });
  else api.start();
}, -10);

start();
