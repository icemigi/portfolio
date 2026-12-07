// Accueil ([lang]/index.astro) : « kerningkastle » en toutes lettres sur toute la largeur de la grille, le portrait au centre,
// devant lui (bulle du portrait et titre qui joue sous la souris retirés au ménage du 07/12).
import { onPage } from '../page';
import { reduced } from '../motion';
import { tick } from '../smooth';

onPage('#name', (ctx) => {
  const n = document.getElementById('name')!, s1 = n.closest<HTMLElement>('.scr')!;
  const pt = document.getElementById('pt3d');
  const AR = 1709 / 2334;                                               // largeur / hauteur du portrait
  const place = () => {
    // le nom remplit exactement la largeur de la grille, d'une marge à l'autre, calé sur l'ENCRE des lettres et non sur leurs
    // boîtes : le trait du « k » part de la marge gauche, celui du « e » finit sur la marge droite. Largeur composée mesurée
    // dans la page elle-même (crénage et interlettrage réels, quel que soit le navigateur) ; sur une toile, seulement les
    // approches de la première et de la dernière lettre (une lettre seule : pas d'interlettrage en jeu ; Safari ne sait pas
    // interlettrer une toile, d'où le décalage du 07/12)
    const W = n.parentElement!.clientWidth, cs = getComputedStyle(n);
    const word = (n.getAttribute('aria-label') || n.textContent || '').trim();
    const nmSpan = n.querySelector<HTMLElement>('[aria-hidden]') || n;
    const c2 = document.createElement('canvas').getContext('2d')!;
    c2.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const first = c2.measureText(word[0]), last = c2.measureText(word[word.length - 1]);
    n.style.fontSize = '100px'; n.style.marginLeft = '0px';
    const ls = parseFloat(getComputedStyle(nmSpan).letterSpacing) || 0;             // interlettrage, aussi posé après la dernière lettre
    const lead = -first.actualBoundingBoxLeft;                                     // blanc avant le trait du « k »
    const tail = last.width - last.actualBoundingBoxRight;                         // blanc après le trait du « e »
    const ink = nmSpan.getBoundingClientRect().width - ls - lead - tail;
    const fs = Math.floor(((100 * W) / ink) * 100) / 100;
    n.style.fontSize = `${fs}px`;
    n.style.marginLeft = `${(-lead * fs) / 100}px`;                               // l'approche gauche du « k » sort de la grille
    if (!pt) return;
    // portrait : centré sur la grille, sur un nombre pair de colonnes (il tombe pile au milieu, ligne 13) ; le plus grand
    // qui tient entre le menu et le bas de l'écran (humeur, flèche), de 10 colonnes au plus (4 au moins ; téléphone : 2 à 4 colonnes sur 4)
    const css = getComputedStyle(document.documentElement), px = (v: string) => parseFloat(css.getPropertyValue(v));
    const m = px('--m'), g = px('--gut'), cols = px('--cols'), head = px('--head') || 56;
    const SW = s1.clientWidth, H = s1.clientHeight, col = (SW - 2 * m - (cols - 1) * g) / cols, span = (k: number) => k * col + (k - 1) * g;
    const room = H - head - 96;                                         // hauteur disponible (humeur et flèche en bas)
    let k = Math.min(cols, cols === 4 ? 4 : 10);
    while (k > (cols === 4 ? 2 : 4) && span(k) / AR > room) k -= 2;
    const w = span(k), h = w / AR;
    pt.style.width = `${w}px`; pt.style.left = `${(SW - w) / 2}px`; pt.style.top = `${head + (room - h) / 2 + 8}px`;
  };
  // posé tout de suite (polices préchargées), puis recalé une fois les polices prêtes ; rien n'apparaît avant d'être à sa place
  const settle = () => { place(); s1.classList.add('placed'); };
  if (document.fonts.status === 'loaded') settle();
  else { place(); document.fonts.ready.then(() => { if (!ctx.signal.aborted) settle(); }); }
  // téléphone : la barre d'adresse qui se replie change la hauteur de quelques px → on ne recale que si la largeur change
  // ou si la hauteur bouge vraiment (rotation, fenêtre redimensionnée)
  let lw = innerWidth, lh = innerHeight;
  addEventListener('resize', () => { if (innerWidth === lw && Math.abs(innerHeight - lh) < 140) return; lw = innerWidth; lh = innerHeight; place(); }, { signal: ctx.signal });

  // le cadre flotte comme les objets de la page Projets (14/11) : il monte et descend à son rythme (± 7 px), la souris le
  // décale selon sa profondeur, et au survol il se soulève de 14 px en grossissant un peu. Rien avec « Réduire les animations ».
  if (pt && !reduced()) {
    const Z = 0.8, lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    let tx = 0, ty = 0, nx = 0, ny = 0, px = 0, py = 0, lift = 0, sc = 1, hov = false;
    addEventListener('pointermove', (e) => {
      tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
      const r = pt.getBoundingClientRect();
      hov = e.pointerType === 'mouse' && e.clientX > r.left + r.width * .12 && e.clientX < r.right - r.width * .12 && e.clientY > r.top + r.height * .08 && e.clientY < r.bottom - r.height * .1;
    }, { passive: true, signal: ctx.signal });
    addEventListener('pointerleave', () => { tx = ty = 0; hov = false; }, { signal: ctx.signal });
    const float = (now: number) => {
      const t = now / 1000;
      nx = lerp(nx, tx, 0.06); ny = lerp(ny, ty, 0.06);
      px = lerp(px, -nx * 28 * Z, 0.08); py = lerp(py, -ny * 20 * Z, 0.08);
      lift = lerp(lift, hov ? -14 : 0, 0.14); sc = lerp(sc, hov ? 1.05 : 1, 0.12);
      const bob = Math.sin(t * 0.8 + 1.3) * 7;
      pt.style.transform = `translate(${px.toFixed(2)}px, ${(py + bob + lift).toFixed(2)}px) scale(${sc.toFixed(4)})`;
    };
    ctx.cleanup(tick(() => { if (!document.hidden) float(performance.now()); }));   // horloge unique du site
  }
});
