// Apparitions calées sur la lecture (07/12, GSAP ScrollTrigger sur le défilement Lenis, scripts/smooth.ts). Aucune durée
// arbitraire, aucun minuteur : chaque élément a un déclencheur lié à sa propre entrée dans la fenêtre.
//  - grands textes (.t56) : chaque mot passe du gris à l'encre, en scrub, pendant que le bloc monte de 85 % à 35 % de la
//    fenêtre (dans les deux sens) ;
//  - section épinglée [data-pin] (UNE par page, son ouverture : services de l'accueil, intro de l'À propos) : elle s'arrête au milieu de la fenêtre le temps
//    que ses mots passent à l'encre — course proportionnelle au nombre de mots, et rien après (la page repart au dernier mot) ;
//  - grands titres (titre d'une étude, « projet suivant », adresse du contact) : révélation par ligne, chaque ligne monte
//    sous son masque à l'entrée (haut du titre à 85 % de la fenêtre), une seule fois — jamais rejouée en remontant ;
//  - visuels des études (img.md) : dévoilés de bas en haut, en scrub, pendant leur entrée.
// Tout est créé au montage de la page et tué à son départ (ctx.cleanup). « Réduire les animations » ou changement de langue :
// rien n'est découpé ni caché.
import { reduced } from './motion';
import { gsap, ScrollTrigger, overscroll, phone as isPhone, refresh, setOverMax, tick } from './smooth';
import type { Ctx } from './page';

const SKIP = '.ap, .note, .vi, .door, .sr, .ph, svg, script, style, .wd';
const TITLES = '.case-h1 .vt, .next-title .vt, .last .mail';

function split(root: HTMLElement): HTMLElement[] {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue?.trim() && !n.parentElement?.closest(SKIP) ? 1 : 2),
  });
  const nodes: Text[] = []; while (w.nextNode()) nodes.push(w.currentNode as Text);
  for (const n of nodes) {
    const f = document.createDocumentFragment();
    for (const part of n.nodeValue!.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { f.appendChild(document.createTextNode(part)); continue; }
      const s = document.createElement('span'); s.className = 'wd'; s.textContent = part; f.appendChild(s);
    }
    n.replaceWith(f);
  }
  return [...root.querySelectorAll<HTMLElement>('.wd')];
}

// un front qui avance de mot en mot, fondu sur deux mots ; p de 0 à 1
const paint = (words: HTMLElement[], p: number) => {
  const f = p * (words.length + 2) - 1;
  words.forEach((w, i) => w.style.setProperty('--k', Math.min(1, Math.max(0, (f - i + 1) / 2)).toFixed(3)));
};

// lignes d'un titre : ses mots regroupés par ligne (mesurée), chaque ligne dans un masque
function lines(el: HTMLElement) {
  const src = el.dataset.src ?? (el.dataset.src = el.innerHTML);
  el.innerHTML = src;
  const words = split(el), rows: HTMLElement[][] = [];
  let top = NaN;
  for (const w of words) { const t = w.offsetTop; if (t !== top) { rows.push([]); top = t; } rows[rows.length - 1].push(w); }
  el.innerHTML = rows.map((r) => `<span class="lnm"><span class="lni">${r.map((w) => w.outerHTML).join(' ')}</span></span>`).join(' ');
  return [...el.querySelectorAll<HTMLElement>('.lni')];
}

// ligne de lecture : à 60 % de la hauteur de la fenêtre ; un mot s'encre en traversant une bande de 30 % centrée sur elle
const READ = 0.6, BAND = 0.3;

export function initWords(ctx: Ctx) {
  if (reduced() || ctx.info.lang) return;
  const made: { kill: () => void }[] = [];
  const lastLine = new Map<HTMLElement, number>();
  const reads: (() => void)[] = [];
  const keep = <T extends { kill: () => void }>(x: T) => { made.push(x); return x; };
  const phone = isPhone();

  // section épinglée : ses grands textes passent à l'encre pendant l'épinglage (course : 26 px de défilement par mot,
  // entre 45 % et 110 % de la hauteur de la fenêtre)
  const pinned = new Set<HTMLElement>();
  if (!phone) document.querySelectorAll<HTMLElement>('[data-pin]').forEach((sec) => {
    const blocks = [...sec.querySelectorAll<HTMLElement>('.t56')].filter((el) => !el.closest('[data-no-words]'));
    const words = blocks.flatMap((b) => { pinned.add(b); return split(b); });
    if (!words.length) return;
    paint(words, 0);
    const run = () => Math.round(Math.min(innerHeight * 1.1, Math.max(innerHeight * .45, words.length * 26)));
    // la section s'arrête au milieu de la fenêtre (en haut si elle est plus haute que la fenêtre, ou si c'est le haut de la page)
    const at = () => { const top = sec.getBoundingClientRect().top + scrollY, h = sec.offsetHeight; return Math.max(0, h >= innerHeight ? top : top + h / 2 - innerHeight / 2); };
    keep(ScrollTrigger.create({ trigger: sec, start: at, end: () => at() + run(), pin: true, scrub: true, invalidateOnRefresh: true,
      onUpdate: (st) => paint(words, st.progress) }));
  });

  // grands textes (hors épinglage) : une ligne de lecture juste sous le centre de la fenêtre (60 % de sa hauteur) ; chaque mot
  // passe du gris à l'encre en la franchissant, les mots d'une même ligne de gauche à droite. Le texte se révèle donc ligne à
  // ligne, au centre de l'écran, quelle que soit sa longueur — sans arrêter la page (un seul épinglage par page).
  document.querySelectorAll<HTMLElement>('.t56').forEach((el) => {
    if (pinned.has(el) || el.closest('[data-no-words]')) return;
    const words = split(el); if (!words.length) return;
    paint(words, 0);
    // position de chaque mot dans son bloc (hauteur, part de la largeur), reprise à chaque recalcul
    let pos: { y: number; x: number }[] = [];
    const measure = () => {
      const r = el.getBoundingClientRect();
      pos = words.map((w) => { const b = w.getBoundingClientRect(); return { y: b.top - r.top + b.height / 2, x: (b.left - r.left) / (r.width || 1) }; });
      lastLine.set(el, r.top + scrollY + Math.max(...pos.map((p) => p.y)));   // dernière ligne, dans le document
    };
    const read = () => {
      if (pos.length !== words.length) measure();   // un déclencheur peut lire avant sa première mesure
      const top = el.getBoundingClientRect().top - overscroll(), L = innerHeight * READ, band = innerHeight * BAND;
      words.forEach((w, i) => {
        const t = (L + band / 2 - (top + pos[i].y)) / band;               // 0 : le mot arrive sur la bande ; 1 : il l'a passée
        w.style.setProperty('--k', Math.min(1, Math.max(0, t * 1.6 - pos[i].x * 0.6)).toFixed(3));
      });
    };
    reads.push(read);
    keep(ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onRefresh: () => { measure(); read(); }, onUpdate: read }));
  });
  // Fin de page : le dernier texte ne peut pas monter jusqu'à la ligne de lecture (la page s'arrête avant). Arrivé tout en
  // bas, le geste continue donc d'avancer sa lecture sans faire bouger la page (smooth.ts, overscroll), juste assez pour que
  // sa dernière ligne franchisse la bande. Longueur reprise après chaque recalcul.
  const tail = () => {
    const maxY = document.documentElement.scrollHeight - innerHeight, line = innerHeight * (READ - BAND / 2);
    let need = 0; lastLine.forEach((y) => { need = Math.max(need, y - line - maxY); });
    setOverMax(need > 0 ? Math.ceil(need + 8) : 0);
  };
  ScrollTrigger.addEventListener('refresh', tail);
  let lastO = 0;
  ctx.cleanup(tick(() => { const o = overscroll(); if (o !== lastO) { lastO = o; reads.forEach((r) => r()); } }));
  ctx.cleanup(() => { ScrollTrigger.removeEventListener('refresh', tail); setOverMax(0); });

  // grands titres : par ligne masquée, une seule fois (pas quand le titre arrive déjà posé : « projet suivant »)
  if (!ctx.info.next) document.querySelectorAll<HTMLElement>(TITLES).forEach((el) => {
    const li = lines(el);
    keep(gsap.fromTo(li, { yPercent: 105 }, { yPercent: 0, ease: 'expo.out', duration: 1.1, stagger: .08,
      // (haut du titre à 85 % de la fenêtre — ou le bas de la page, si le titre n'y monte jamais : sinon il resterait masqué)
      scrollTrigger: { trigger: el, once: true, start: () => Math.min(el.getBoundingClientRect().top + scrollY - innerHeight * 0.85, ScrollTrigger.maxScroll(window) - 2) } }));
  });

  // visuels des études : dévoilés de bas en haut pendant leur entrée
  document.querySelectorAll<HTMLElement>('.screens-host.case img.md').forEach((m) => {
    keep(gsap.fromTo(m, { clipPath: 'inset(100% 0 0 0)', scale: 1.06 }, { clipPath: 'inset(0% 0 0 0)', scale: 1, ease: 'none',
      scrollTrigger: { trigger: m, start: 'top 95%', end: 'top 55%', scrub: true } }));
  });

  ctx.cleanup(() => made.forEach((x) => x.kill()));
  ctx.raf(refresh);   // tout est posé : positions remesurées une fois
}
