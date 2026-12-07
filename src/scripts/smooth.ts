// Socle du défilement (07/12) : le document défile pour de vrai, lissé par Lenis (lissage 0,1), et GSAP ScrollTrigger
// cale les apparitions et les épinglages sur ce défilement. UNE seule horloge : le ticker de GSAP fait avancer Lenis, puis
// tout ce qui s'y abonne (tick() : boucles WebGL, etc.) — la vélocité de Lenis est partagée (velocity()).
// Recalculs (ScrollTrigger.refresh) : polices chargées, images chargées, taille du contenu qui change, nouvelle page.
// Le doigt garde le défilement natif du téléphone ; les zones qui gèrent leur propre défilement (menu, piste de l'archive,
// iframes du Lab) sont laissées au navigateur. « Réduire les animations » : pas de lissage.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced } from './motion';

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

/** Seuil unique du téléphone (même valeur que les @media (max-width: 760px) du CSS) : épinglages, parallaxe, mises en page. */
export const PHONE = '(max-width: 760px)';
export const phone = () => matchMedia(PHONE).matches;

export const lenis: Lenis | null = reduced() ? null : new Lenis({
  lerp: 0.1,
  autoRaf: false,                                 // c'est le ticker de GSAP qui le fait avancer
  prevent: (node: HTMLElement) => !!node.closest?.('[data-own-wheel], [data-own-touch], .track, .card, iframe'),
  virtualScroll: (d) => beyondEnd(d.deltaY, d.event),
});

// ---------- au-delà du bas de page ----------
// La page arrivée tout en bas, le geste continue d'avancer la lecture du dernier texte (words.ts) sans que la page bouge :
// « over » (px) s'ajoute à la position, jusqu'à overMax ; en remontant, il recule d'abord, puis la page repart. Lissé comme
// le défilement (même lissage que Lenis).
let over = 0, overS = 0, overMax = 0;
function beyondEnd(dy: number, e: WheelEvent | TouchEvent) {
  if (!overMax || !lenis) return true;
  const atEnd = lenis.scroll >= lenis.limit - 1;
  const take = (dy > 0 && atEnd && over < overMax) || (dy < 0 && over > 0);
  if (!take) return true;
  over = Math.min(overMax, Math.max(0, over + dy));
  if (e.cancelable && e.type === 'wheel') e.preventDefault();   // la page ne bouge pas pendant ce temps
  return false;
}
/** Lecture au-delà du bas de page (px, lissée). */
export const overscroll = () => overS;
/** Longueur de lecture permise au-delà du bas de page (0 : aucune) ; remise à zéro à chaque nouvelle page. */
export function setOverMax(px: number) { overMax = Math.max(0, px); over = Math.min(over, overMax); if (!overMax) over = overS = 0; }

// horloge unique : Lenis d'abord, puis les abonnés (temps en s, écart depuis l'image précédente en s)
type Tick = (t: number, dt: number) => void;
const subs = new Set<Tick>();
let last = 0;
gsap.ticker.add((t) => {
  lenis?.raf(t * 1000);
  overS = Math.abs(over - overS) < 0.1 ? over : overS + (over - overS) * 0.1;
  const dt = last ? Math.min(0.05, t - last) : 0; last = t;
  subs.forEach((f) => f(t, dt));
});
gsap.ticker.lagSmoothing(0);
/** S'abonner à l'horloge unique ; renvoie la fonction de désabonnement. */
export function tick(f: Tick) { subs.add(f); return () => { subs.delete(f); }; }
/** Vitesse du défilement (px par image, signée), 0 sans lissage. */
export const velocity = () => lenis?.velocity ?? 0;

if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  // nouvelle page (navigation sans rechargement) : Lenis reprend la hauteur et la position posées par le navigateur
  document.addEventListener('astro:after-swap', () => { lenis.resize(); lenis.scrollTo(scrollY, { immediate: true, force: true }); });
  // menu plein écran du téléphone : la page ne défile plus dessous
  new MutationObserver(() => document.documentElement.classList.contains('menu-open') ? lenis.stop() : lenis.start())
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

// Défilement demandé par le site (liens, section d'ouverture, clavier) : lissé par Lenis, ou instantané.
export function scrollToY(y: number, smooth: boolean) {
  if (lenis) lenis.scrollTo(y, { immediate: !smooth, force: true });
  else scrollTo({ top: y, behavior: smooth && !reduced() ? 'smooth' : 'instant' });
}

// ---------- recalculs : toutes les positions (déclencheurs, épinglages, caches) sont remesurées ensemble ----------
let pending = 0, settled = 0;
/** Demande un recalcul (regroupé à l'image suivante). */
export function refresh() {
  if (pending) return;
  // (triangulation dans l'ordre de la page, pas dans l'ordre de création : un épinglage plus haut décale ceux d'en dessous)
  pending = requestAnimationFrame(() => { pending = 0; lenis?.resize(); ScrollTrigger.sort(); ScrollTrigger.refresh(); settled = performance.now(); });
}
document.fonts?.ready.then(refresh);
addEventListener('load', refresh);
// une image qui arrive tard change la hauteur de la page : on remesure
document.addEventListener('load', (e) => { if ((e.target as Element)?.tagName === 'IMG') refresh(); }, true);
// (un recalcul change lui-même la hauteur — espaces des épinglages : on ignore ce qui suit de près un recalcul)
new ResizeObserver(() => { if (performance.now() - settled > 400) refresh(); }).observe(document.body);
