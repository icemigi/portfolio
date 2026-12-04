// Mouvement validé (étape 6) : lettres et vignettes.
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EASE_SLIDE = 'cubic-bezier(.7,0,.2,1)';
export const EASE_OUT = 'cubic-bezier(.2,.7,.2,1)';

// Texte non animé : vignettes, menus, médias, champs (essai huyml, 04/12 : « tout doit avoir la même anim de texte » — les
// libellés Geist Mono et les boutons « (…) + » s'écrivent désormais lettre à lettre, comme le reste).
const SKIP = '.vi, .door, .ph, .s1-late, header, nav, svg, canvas, iframe, input, textarea, [contenteditable], [data-still], .sr, script, style';

function textNodes(root: Element, extraSkip?: string) {
  const skip = extraSkip ? `${SKIP}, ${extraSkip}` : SKIP;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue && n.nodeValue.trim() && !n.parentElement?.closest(skip) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const out: Text[] = [];
  while (w.nextNode()) out.push(w.currentNode as Text);
  return out;
}

// Lettre par lettre : chaque lettre reste un span en ligne (crénage exact), monte de .35em.
// 28 ms d'écart (la cascade se voit), 420 ms par lettre ; sur un long texte, l'écart régulier se resserre pour finir en ~1,8 s (15/11 : 1,4 → 1,8).
// Les apartés (.note) s'écrivent en léger décalé : chacun un peu après son mot, dans l'ordre du texte, l'un après l'autre.
// Renvoie la fin de l'animation (ms). À la fin, le texte est rassemblé en nœuds de texte.
// Rassemblement différé : sur Safari (WebKit), un texte découpé en spans perd son crénage ; le recoller à la fin
// de l'animation ferait sauter les lettres d'un coup. On garde donc les spans tant que le texte est à l'écran,
// et on ne recolle qu'une fois l'écran sorti du cadre (settle), ou juste avant une nouvelle apparition.
const pending = new Map<Element, () => void>();
// animations posées par le script (apparitions) : les animations CSS (flottement, points de la bulle…) en sont exclues — elles sont
// souvent infinies, et Firefox refuse de terminer une animation infinie (erreur relevée dans Zen, 14/11)
const own = (root: Element) => root.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition) && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
export function settle(root: Element) {
  for (const [el, fn] of pending) if (root === el || root.contains(el)) { fn(); pending.delete(el); }
}

// Grand titre : une lettre en ligne ne peut pas monter par transform, et monter par « top » compte comme un décalage de mise
// en page. Ses lettres passent donc en inline-block, le crénage perdu étant mesuré puis reporté : rien ne bouge d'un pixel.
function holdKerning(chars: HTMLElement[]) {
  const before = chars.map((c) => c.getBoundingClientRect());
  chars.forEach((c) => (c.style.display = 'inline-block'));
  const after = chars.map((c) => c.getBoundingClientRect());
  const fs = parseFloat(getComputedStyle(chars[0]).fontSize);
  chars.forEach((c, i) => {
    if (!i || Math.abs(before[i].top - before[i - 1].top) > fs / 2) return; // première lettre de sa ligne
    const gap = before[i].left - before[i - 1].left - (after[i].left - after[i - 1].left);
    if (Math.abs(gap) > 0.01) c.style.marginLeft = `${(gap / fs).toFixed(4)}em`;
  });
}

// Grand titre de l'accueil : il s'écrit de gauche à droite, chaque lettre passe par des caractères tirés au hasard
// (majuscules, minuscules, chiffres, signes) de largeur voisine — le mot ne tressaute pas — puis se fixe.
// Les changements ralentissent avant l'arrêt, comme une roue qui se pose. ~1,1 s pour « kerningkastle ».
const SCR_POOL = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&?!@#%*+=/§¶<>{}[]$€'];
// texte courant : seulement des lettres de même casse (pas de signes) — un frémissement au bout de la plume, pas une friture
const LOW = [...'abcdefghijklmnopqrstuvwxyz'], UP = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const SCR = { step: 70, mix: 400, fast: 48, slow: 115, overlay: false }; // 11/11 : un tiers plus lent
// écritures mélangées en cours (titre, apartés) : on peut les arrêter net, chaque lettre reprenant la sienne (changement de langue)
const LIVE = new Set<() => void>();
export function stopScrambles() { [...LIVE].forEach((f) => f()); }
// départ de la page : écritures en cours arrêtées, textes en attente de rassemblement oubliés (leurs éléments s'en vont avec la page)
export function resetMotion() { stopScrambles(); pending.clear(); }
// Apparition pilotée par le défilement (revealScrub, 14/11) : pendant sa préparation, les mélanges s'inscrivent ici au lieu
// de partir seuls, et aucun son n'est joué ; ensuite, chaque mélange se rend à l'instant demandé (avant ou arrière).
type Scr = { render: (t: number) => void; end: number };
let SCRUB: Scr[] | null = null;
let MUTE = false;
// Mélange de lettres : chaque lettre passe par des signes tirés au hasard (calculés d'avance), puis se fixe. render(t) affiche
// l'état à l'instant t (ms depuis le départ) : joué seul, une horloge l'appelle à chaque image ; piloté, le défilement l'appelle.
function scramble(chars: HTMLElement[], delay: number, R: typeof SCR = SCR): () => void {
  const fs = parseFloat(getComputedStyle(chars[0]).fontSize);
  const cx = document.createElement('canvas').getContext('2d')!;
  cx.font = `${getComputedStyle(chars[0]).fontWeight} ${fs}px ${getComputedStyle(chars[0]).fontFamily}`;
  const wOf = new Map(SCR_POOL.map((c) => [c, cx.measureText(c).width]));
  const plan = chars.map((sp, i) => {
    const c = sp.textContent!, target = cx.measureText(c).width;
    let pool: string[];
    if (R.overlay) {                                                     // texte courant : même casse, largeur à 12 % près, sinon rien
      const src = c !== c.toUpperCase() ? LOW : c !== c.toLowerCase() ? UP : [];
      pool = src.filter((x) => x !== c && Math.abs((wOf.get(x) ?? cx.measureText(x).width) - target) <= target * 0.12);
    } else {
      const near = SCR_POOL.filter((x) => x !== c && Math.abs(wOf.get(x)! - target) <= target * 0.18);
      pool = near.length > 2 ? near : SCR_POOL;
    }
    // titre : la case garde la largeur exacte de sa lettre (crénage reporté compris) ; texte courant (overlay) : la lettre reste
    // en place, invisible, et le signe tiré au hasard se pose par-dessus — la mise en page ne bouge jamais, aucun mot ne se coupe
    if (!R.overlay && pool.length >= 2) { sp.style.width = `${(sp.getBoundingClientRect().width / fs).toFixed(4)}em`; sp.style.textAlign = 'center'; }
    const start = sp.dataset.d ? +sp.dataset.d : delay + i * R.step;   // instant propre à la lettre s'il est connu (cascade du texte)
    const steps: { t: number; ch: string }[] = [];
    if (pool.length >= 2) {                                              // chiffre, ponctuation : la lettre apparaît telle quelle
      let last = '', t = 0;
      while (t < R.mix) { let r; do r = pool[(Math.random() * pool.length) | 0]; while (r === last && pool.length > 1); last = r; steps.push({ t: start + t, ch: r }); t += R.fast + (R.slow - R.fast) * (t / R.mix) ** 2; }
    }
    sp.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: start, fill: 'backwards' });
    return { sp, c, start, steps, endT: start + R.mix, shown: '' };
  });
  // texte courant (overlay) : le signe de passage est un élément à part, posé au-dessus de sa lettre, dans l'écran qui la
  // contient (il défile avec elle). Un ::after dans la lettre coupait le crénage avec ses voisines (le mot s'élargissait
  // d'environ 2 %, une ligne pleine passait à la ligne et le bloc sautait) ; ici la lettre ne contient que sa lettre.
  const box = R.overlay ? (chars[0].closest<HTMLElement>('.scr') || document.body) : null;
  const marks = new Map<HTMLElement, HTMLElement>();
  const mark = (sp: HTMLElement, ch: string) => {
    let m = marks.get(sp);
    if (!m) {
      m = document.createElement('span'); m.className = 'scx'; m.setAttribute('aria-hidden', 'true');
      const cs = getComputedStyle(sp), r = sp.getBoundingClientRect(), b = box!.getBoundingClientRect();
      // interligne = hauteur de la lettre : le signe tombe sur elle même quand son texte a un interligne nul (apartés)
      m.style.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize}/${r.height}px ${cs.fontFamily}`;
      m.style.letterSpacing = cs.letterSpacing;
      const sx = box === document.body ? scrollX : box!.scrollLeft, sy = box === document.body ? scrollY : box!.scrollTop;
      m.style.left = `${r.left + r.width / 2 - b.left + sx}px`; m.style.top = `${r.top - b.top + sy}px`;
      box!.appendChild(m); marks.set(sp, m);
    }
    m.textContent = ch;
  };
  const unmark = (sp: HTMLElement) => { marks.get(sp)?.remove(); marks.delete(sp); };
  const render = (t: number) => {
    for (const p of plan) {
      let ch = '';
      if (p.steps.length && t >= p.start && t < p.endT) { for (const st of p.steps) { if (st.t <= t) ch = st.ch; else break; } }
      if (ch === p.shown) continue;
      p.shown = ch;
      if (!ch) { if (R.overlay) { p.sp.classList.remove('sx'); unmark(p.sp); } else { p.sp.textContent = p.c; if (t >= p.endT) { p.sp.style.width = ''; p.sp.style.textAlign = ''; } } }
      else if (R.overlay) { mark(p.sp, ch); p.sp.classList.add('sx'); }
      else p.sp.textContent = ch;
    }
  };
  const end = Math.max(...plan.map((p) => p.endT));
  if (SCRUB) { SCRUB.push({ render, end }); return () => render(Infinity); }
  // joué seul : une horloge rend l'état à chaque image ; arrêt immédiat (écran quitté, nouvelle apparition, changement de langue) :
  // chaque lettre reprend la sienne
  const t0 = performance.now();
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); render(Infinity); LIVE.delete(stop); };
  const loop = (now: number) => { const t = now - t0; render(t); if (t < end) raf = requestAnimationFrame(loop); else { render(Infinity); LIVE.delete(stop); } };
  raf = requestAnimationFrame(loop);
  LIVE.add(stop);
  return stop;
}
// Apparition du texte (essai huyml, 04/12, « dé-slopper ») : plus de lettres brouillées — chaque bloc de texte (paragraphe,
// titre, libellé, lien…) monte légèrement en fondu, l'un après l'autre dans l'ordre de la page. Même signature qu'avant :
// renvoie la fin de l'apparition (ms). L'ancienne écriture lettre à lettre reste plus haut (lettersScramble), inutilisée.
const BLOCK = 'p, h1, h2, h3, h4, h5, h6, li, dt, dd, figcaption, blockquote, .lab, .mono, .bp, a';
export function letters(root: Element, delay = 300, extraSkip?: string): number {
  if (reduced()) return 0;
  const blocks: HTMLElement[] = [];
  for (const t of textNodes(root, extraSkip)) {
    const b = (t.parentElement?.closest(BLOCK) as HTMLElement | null) ?? t.parentElement;
    if (b && root.contains(b) && !blocks.includes(b) && !blocks.some((x) => x.contains(b))) blocks.push(b);
  }
  if (!blocks.length) return delay;
  const gap = Math.min(70, 700 / blocks.length), D = 650;
  blocks.forEach((b, i) => b.animate([{ opacity: 0, translate: '0 .4em' }, { opacity: 1, translate: '0 0' }], { duration: D, delay: delay + i * gap, easing: EASE_OUT, fill: 'backwards' }));
  return delay + (blocks.length - 1) * gap + D;
}


function lettersScramble(root: Element, delay = 300, extraSkip?: string): number {
  if (reduced()) return 0;
  settle(root);
  const nodes = textNodes(root, extraSkip);
  const isNote = (t: Text) => !!t.parentElement?.closest('.note, .ap');
  if (!nodes.length) return 0;
  const total = Math.max(1, nodes.reduce((n, t) => n + (isNote(t) ? 0 : t.nodeValue!.replace(/\s/g, '').length), 0)); // apartés hors budget : ils viennent après
  // « à propos » (data-letters-slow) : un tiers plus lent, le texte d'affiche y est long (11/11) ; ailleurs, rythme d'origine
  const slow = !!root.closest('[data-letters-slow]');
  const step = slow ? Math.min(38, 2400 / total) : Math.min(28, 1800 / total);
  const groups: { text: string; first: ChildNode; last: ChildNode }[] = [];
  const R = slow ? { step, mix: Math.max(85, step * 2.6), fast: 30, slow: 46, overlay: true } : { step, mix: Math.max(60, step * 2.5), fast: 22, slow: 34, overlay: true };
  const mixed: HTMLElement[] = [], named: HTMLElement[] = [], noted: HTMLElement[] = [];
  const notes: { at: number; chars: HTMLElement[] }[] = []; // apartés : instant où leur mot s'est fixé, et leurs lettres
  let k = 0;
  for (const n of nodes) {
    const text = n.nodeValue!;
    const isName = !!n.parentElement?.closest('.name, .mail');          // titre de l'accueil et grande adresse : rythme du titre
    const note = isNote(n);                                             // aparté : mélangé à part (Geist Mono, autres largeurs), en décalé
    if (note) notes.push({ at: delay + Math.max(0, k - 1) * step + R.mix, chars: [] });
    // lecteurs d'écran : le texte entier (span .sr, invisible, hors mise en page) ; les lettres animées leur sont masquées.
    // Sans lui, un lien ou un paragraphe découpé en lettres n'avait plus de nom lisible (« lien », sans plus).
    const f = document.createDocumentFragment(), sr = document.createElement('span'), hid = document.createElement('span');
    sr.className = 'sr'; sr.textContent = text; hid.setAttribute('aria-hidden', 'true');
    f.append(sr, hid);
    // les lettres d'un mot restent soudées (span .sw insécable) : un mot découpé en lettres ne se coupe jamais en fin de ligne
    let word: HTMLElement | null = null;
    for (const c of text) {
      if (/\s/.test(c)) { hid.appendChild(document.createTextNode(c)); word = null; continue; }
      const sp = document.createElement('span');
      sp.className = 'ch'; sp.textContent = c;
      if (!word) { word = document.createElement('span'); word.className = 'sw'; hid.appendChild(word); }
      word.appendChild(sp);
      if (isName) { named.push(sp); k++; continue; }
      if (note) { notes[notes.length - 1].chars.push(sp); noted.push(sp); continue; } // instant fixé après la boucle
      // tout le texte s'écrit comme le titre : signes tirés au hasard, puis la bonne lettre, en cascade
      sp.dataset.d = String(delay + k++ * step);               // instant d'apparition (la vignette qui suit en part)
      mixed.push(sp);
    }
    const first = f.firstChild!, last = f.lastChild!;
    n.replaceWith(f);
    groups.push({ text, first, last });
  }
  if (named.length) holdKerning(named);
  named.forEach((sp, i) => (sp.dataset.n = String(delay + i * SCR.step))); // instant du titre (même calcul que scramble) : repère du son
  // front d'écriture étroit : chaque lettre ne se mélange que ~2,5 pas de cascade (deux ou trois lettres à la fois), 2-3 changements
  // apartés : chacun part 100 ms après que son mot s'est fixé, au pas du texte, jamais avant la fin du précédent ;
  // une note longue (petit texte gris des études) s'écrit en 0,8 s au plus : au pas du texte, elle durait jusqu'à 7 s
  let notesEnd = 0;
  for (const nt of notes) {
    const at = Math.max(nt.at + 100, notesEnd), ns = Math.min(step, 800 / nt.chars.length);
    nt.chars.forEach((sp, i) => (sp.dataset.d = String(at + i * ns)));
    notesEnd = at + nt.chars.length * ns;
  }
  const stops = [mixed, noted].filter((c) => c.length).map((c) => scramble(c, delay, R));
  const stopText = () => stops.forEach((f) => f());
  const stopScramble = named.length ? scramble(named, delay) : null;
  const written = Math.max(notesEnd, delay + k * step); // dernière lettre posée, apartés compris
  // le son suit les lettres une à une (22/11) : chaque lettre, aparté ou lettre de titre a son instant exact, programmé sur
  // l'horloge audio (sound.ts, « seq ») ; l'apparition pilotée par le défilement (revealScrub) joue les mêmes repères en direct
  if (!MUTE) dispatchEvent(new CustomEvent('kk:sound', { detail: { name: 'seq', ev: letterCues(root) } }));
  const textEnd = written + 300;
  // les parenthèses du texte courant s'écrivent à leur place dans la cascade, comme le reste du texte
  const end = textEnd;
  pending.set(root, () => {
    stopScramble?.(); stopText();
    own(root).forEach((a) => a.finish());
    for (const { text, first, last } of groups) {
      if (!first.parentNode) continue;
      first.before(document.createTextNode(text));
      let el: ChildNode | null = first;
      while (el) { const nx: ChildNode | null = el === last ? null : el.nextSibling; el.remove(); el = nx; }
    }
  });
  return end;
}

// Ce que les lettres ne couvrent pas (cachet, heure de Paris réécrite par l'horloge) (essai huyml, 04/12) : chacun
// entre dans la cascade à l'instant où s'écrit la lettre qui le précède dans la page — le libellé d'en-tête au départ, les
// liens et le pied de page au fil du texte —, en fondu avec une légère montée. À appeler après letters() (lettres datées).
const INLINE = '.seal-w, [data-clock] p';
function fadeInline(root: Element, start: number) {
  if (reduced()) return;
  const items = [...root.querySelectorAll<HTMLElement>(INLINE)];
  if (!items.length) return;
  const chars = [...root.querySelectorAll<HTMLElement>('.ch[data-d]')];
  items.filter((el) => !el.querySelector('.ch')).forEach((el, i) => { // déjà écrit lettre à lettre : rien à ajouter
    let d = start + Math.min(i, 3) * 60;
    for (const c of chars) {
      if (c.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) d = Math.max(d, +c.dataset.d! + 40);
      else break;
    }
    el.animate([{ opacity: 0, translate: '0 .35em' }, { opacity: 1, translate: '0 0' }], { duration: 420, delay: d, easing: EASE_OUT, fill: 'backwards' });
  });
}

// Libellé seul (pages dont l'entrée n'est pas une apparition d'écran : Projets, Archive, Ce que j'aime) : le même fondu que
// les libellés de fadeInline. paused : posé caché dès maintenant, joué plus tard (play()) — jamais visible avant son entrée.
export function fadeLabel(el: Element | null, delay = 150, paused = false): Animation | null {
  if (!el || reduced()) return null;
  const a = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay, easing: EASE_OUT, fill: 'backwards' });
  if (paused) a.pause();
  return a;
}

// Vignettes-images : empilées et agrandies au centre de l'écran, elles rejoignent leur place l'une après l'autre
// (900 ms, 80 ms d'écart). `frame` = l'écran qui glisse (ses coordonnées servent de repère).
// Icônes (.vi.lg, logos de la Stack) : simple éclosion rapide (380 ms, 35 ms d'écart), en même temps que les lettres.
export function vignettes(frame: Element, delay = 300): number {
  if (reduced()) return delay;
  frame.querySelectorAll<HTMLElement>('.vi.lg').forEach((v, i) => v.animate(
    [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }],
    { duration: 380, delay: delay + 120 + i * 35, easing: EASE_OUT, fill: 'backwards' },
  ));
  const vis = [...frame.querySelectorAll<HTMLElement>('.vi:not(.lg), .door')];
  if (!vis.length) return delay;
  const cx = innerWidth / 2, cy = innerHeight / 2, fr = frame.getBoundingClientRect();
  vis.forEach((v, i) => {
    const r = v.getBoundingClientRect();
    const dx = cx - (r.left - fr.left + r.width / 2), dy = cy - (r.top - fr.top + r.height / 2);
    v.animate([
      { opacity: 0, transform: `translate(${dx}px, ${dy + 24}px) scale(1.6)` },
      { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(1.6)`, offset: 0.3 },
      { opacity: 1, transform: 'translate(0, 0) scale(1)' },
    ], { duration: 900, delay: delay + i * 80, easing: EASE_SLIDE, fill: 'backwards' });
  });
  return delay + 900 + (vis.length - 1) * 80 - 150;
}

// Vignettes dans la cascade : chacune éclôt quand la cascade du texte arrive jusqu'à elle (juste après la lettre qui la
// précède, sa parenthèse ouvrante), d'un petit rebond ; les icônes de la stack, de même.
function cascadeVignettes(frame: Element, start: number) {
  if (reduced()) return;
  const chars = [...frame.querySelectorAll<HTMLElement>('.ch[data-d]')].filter((c) => !c.closest('.note, .ap')); // apartés écrits plus tard
  frame.querySelectorAll<HTMLElement>('.vi, .door').forEach((v) => {
    const before = chars.filter((c) => c.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    v.animate([{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 520, delay: before ? +before.dataset.d! + 70 : start, easing: 'cubic-bezier(.34, 1.4, .6, 1)', fill: 'backwards' });
  });
}

// Apparition d'un écran : libellés, puis le texte en cascade, les vignettes éclosant à leur place dans la cascade.
export function reveal(frame: Element, delay = 300, extraSkip?: string) {
  const start = delay + 120;
  const end = letters(frame, start, extraSkip);
  fadeInline(frame, delay);
  cascadeVignettes(frame, start);
  afterText(frame, end);
  return end;
}

// Repères sonores d'une apparition (22/11) : [instant ms, genre]. Lettres du texte (début de mot : « word », sinon « type »),
// apartés (« note »), lettres du titre (« name ») ; et, lus sur les animations posées : vignettes (« pop »), images masquées
// (« reveal », avec leur durée), libellés mono (« label »).
type Cue = [number, string, number?];
function letterCues(root: Element): Cue[] {
  const out: Cue[] = [];
  // début de mot : un blanc entre la lettre précédente et celle-ci (les lettres sont parfois découpées une à une ailleurs, hola.ts :
  // on lit le texte qui les sépare plutôt que leur parent)
  const r = document.createRange();
  let prev: Element | null = null;
  root.querySelectorAll<HTMLElement>('.ch[data-d], .ch[data-n]').forEach((c) => {
    let w = !prev;
    if (prev) { r.setStartAfter(prev); r.setEndBefore(c); w = /\s/.test(r.toString()); }
    prev = c;
    if (c.dataset.n) { out.push([+c.dataset.n, 'name']); return; }
    out.push([+c.dataset.d!, c.closest('.note, .ap') ? 'note' : w ? 'word' : 'type']);
  });
  return out.sort((a, b) => a[0] - b[0]);
}
function animCues(anims: Animation[]): Cue[] {
  const out: Cue[] = [];
  for (const a of anims) {
    const fx = a.effect as KeyframeEffect | null, el = fx?.target as Element | null;
    if (!fx || !el || el.classList.contains('ch')) continue;
    const { delay = 0, duration } = fx.getTiming(), d = Number(duration) || 0;
    if (el.matches('.vi, .door')) out.push([+delay, 'pop']);
    else if (el.matches('img.md')) out.push([+delay, 'reveal', d]);
    else if (el.matches('.mono, .seal-w')) out.push([+delay, 'label']);
  }
  return out;
}
const cue = (name: string, o: object = {}) => dispatchEvent(new CustomEvent('kk:sound', { detail: { name, ...o } }));

// Apparition pilotée par le défilement (14/11, comme le suivi de progression de Locomotive) : la même chorégraphie que
// reveal(), préparée à l'arrêt ; set(t) la place à l'instant t (0 → total), dans un sens comme dans l'autre (rembobinage).
export function revealScrub(frame: Element) {
  const prev = SCRUB; SCRUB = []; MUTE = true;
  let end = 0;
  try { end = reveal(frame, 0); } finally { MUTE = false; }
  const scr = SCRUB!; SCRUB = prev;
  // images (études de cas) : elles se découvrent de bas en haut sous leur masque, avec une légère échelle, l'une après l'autre ;
  // pilotées comme le texte, elles se recouvrent en remontant
  const span = Math.max(700, end * 0.8);
  [...frame.querySelectorAll<HTMLElement>('img.md')].slice(0, 8).forEach((m, i) => m.animate(
    [{ clipPath: 'inset(100% 0 0 0)', scale: '1.08' }, { clipPath: 'inset(0 0 0 0)', scale: '1' }],
    { duration: span, delay: i * 90, easing: EASE_SLIDE, fill: 'backwards' },
  ));
  const anims = own(frame);
  anims.forEach((a) => a.pause());
  const total = Math.max(end, ...scr.map((x) => x.end), ...anims.map((a) => Number(a.effect?.getComputedTiming().endTime) || 0));
  // son (22/11) : à chaque image, les repères franchis depuis l'image précédente sonnent — en avant, chacun le sien (au plus un
  // de chaque genre par image) ; à l'envers (rembobinage), un frottement léger ; un saut (remise à zéro, retour à la fin) se tait
  const cues = [...letterCues(frame), ...animCues(anims)].sort((a, b) => a[0] - b[0]);
  let was = 0;
  const sound = (v: number) => {
    const from = was; was = v;
    if (v === from || Math.abs(v - from) > 260 || !cues.length) return;
    if (v < from) { if (cues.some(([t]) => t > v && t <= from)) cue('rewind'); return; }
    const hit = new Map<string, Cue[]>();
    for (const c of cues) { if (c[0] > v) break; if (c[0] > from || (from === 0 && c[0] === 0)) hit.set(c[1], [...(hit.get(c[1]) || []), c]); }
    if (hit.has('word')) cue('word'); else if (hit.has('type')) cue('type');
    for (const k of ['note', 'name', 'label']) if (hit.has(k)) cue(k);
    hit.get('pop')?.slice(0, 2).forEach((_, i) => cue('pop', { at: i * 0.03 }));
    const rv = hit.get('reveal'); if (rv) cue('reveal', { span: (rv[0][2] || 700) / 1000 });
  };
  const set = (t: number) => { const v = Math.max(0, Math.min(total, t)); anims.forEach((a) => { a.currentTime = v; }); scr.forEach((x) => x.render(v >= total ? Infinity : v)); sound(v); };
  set(0);
  // text : instant où la dernière lettre apparaît (sans les finitions du mélange) — le rembobinage part de là
  const last = Math.max(0, ...[...frame.querySelectorAll<HTMLElement>('.ch[data-d]')].map((c) => +c.dataset.d!));
  // cancel : les animations mises en pause ici restent sinon attachées au document (avec leurs éléments) après le départ de la page
  return { total, text: Math.min(total, last ? last + 60 : end), set, cancel: () => anims.forEach((a) => a.cancel()) };
}

// Une fois le texte écrit : le bouton « (…) + » apparaît, et son + fait un tour pour attirer l'œil.
function afterText(frame: Element, end: number) {
  if (reduced()) return;
  frame.querySelectorAll<HTMLElement>('.more .bp, .bp.cta').forEach((b) => {
    b.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.max(0, end - 200), easing: EASE_OUT, fill: 'backwards' });
    b.querySelector('.sg')?.animate([{ rotate: '-90deg' }, { rotate: '0deg' }], { duration: 420, delay: Math.max(0, end - 100), easing: EASE_OUT, fill: 'backwards' });
  });
}
