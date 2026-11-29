// Lab : une salle plein écran par pièce, chacune à sa propre adresse (/xx/lab/<id>/).
// kind 'font'  : fonte libre — texte modifiable au clavier + Télécharger (font : la fonte jouée dans le testeur)
// kind 'slot'  : pièce à intégrer (emplacement)
export type Room = {
  id: string;
  year: string;
  kind: 'font' | 'slot' | 'embed';
  src?: string; // embed : page autonome (dans /public/lab/)
  file?: string; // fonte : fichier à télécharger
  font?: Font;    // fonte : ce que le testeur affiche
  wip?: boolean;  // en travaux : mention « (en travaux) » dans la liste du Lab
  en: { title: string; cat: string; note: string };
  fr: { title: string; cat: string; note: string };
};

// fonte d'une salle 'font' : famille et fichier WOFF2 du testeur, texte de départ ; alt = second style à basculer
// (ex. le contour de HIMARE) ; tip = une phrase de plus dans l'aide (ce que la fonte cache au clavier)
export type Font = {
  family: string;
  src: string;
  sample: string;
  size?: number;  // corps du testeur, relatif (1 = corps commun) : une fonte très large passe sous 1 pour que son texte de départ tienne sur une ligne
  alt?: { family: string; src: string; label: { fr: string; en: string } };
  tip?: { fr: string; en: string };
};

const all: Room[] = [
  {
    id: 'vexillology', year: '2026', kind: 'embed', src: '/lab/vexillology/index.html',
    fr: { title: 'Systemic Vexillology', cat: 'Générateur', note: 'Des planches de drapeaux tirés de seize systèmes graphiques, jamais deux fois le même sur une ligne ou une colonne. Un clic relance un drapeau, ou toute la planche. p5.js.' },
    en: { title: 'Systemic Vexillology', cat: 'Generator', note: 'Boards of flags drawn from sixteen graphic systems, never the same twice in a row or column. One click re-rolls a flag, or the whole board. p5.js.' },
  },
  {
    id: 'ascii', year: '2026', kind: 'embed', src: '/lab/ascii/index.html',
    fr: { title: 'Matrice systémique', cat: 'Expérience', note: 'Une trame de caractères mono qui tourne en vortex autour du curseur ; certains caractères s\'allument en aplats de couleur. p5.js.' },
    en: { title: 'Systemic Matrix', cat: 'Experiment', note: 'A grid of mono characters spinning in a vortex around the cursor; some characters light up as flat colour blocks. p5.js.' },
  },
  {
    id: 'gravity', year: '2026', wip: true, kind: 'embed', src: '/lab/gravity/index.html',
    fr: { title: 'Lettres qui tombent', cat: 'Affiche générative', note: 'Une affiche qui se compose toute seule : chaque clic lâche une lettre, qui tombe et s\'empile dans la grille. Les lettres ont un vrai corps physique, taillé sur leur dessin. p5.js, Matter.js.' },
    en: { title: 'Falling letters', cat: 'Generative poster', note: 'A poster that composes itself: every click drops a letter, which falls and piles up in the grid. Each letter has a real physical body, cut to its shape. p5.js, Matter.js.' },
  },
  {
    id: 'physarum', year: '2026', wip: true, kind: 'embed', src: '/lab/physarum/index.html',
    fr: { title: 'Lettres qui poussent', cat: 'Automate cellulaire', note: 'Des lettres qui se forment comme une culture : un automate cellulaire pousse dans le contour du glyphe, puis glisse vers la lettre suivante. On peut y déposer sa propre image. p5.js.' },
    en: { title: 'Growing letters', cat: 'Cellular automaton', note: 'Letters that grow like a culture: a cellular automaton spreads inside the glyph outline, then morphs into the next letter. You can drop in your own image. p5.js.' },
  },
  {
    id: 'farquaad', year: '2025', kind: 'font', file: '/fonts/farquaad/farquaad.zip',
    font: { family: 'Farquaad', src: '/fonts/farquaad/Farquaad-Regular.woff2', sample: 'farquaad', size: 1.4 },
    fr: { title: 'Farquaad', cat: 'Fonte', note: 'Une gothique très étroite, en bas de casse seule, construite sur une grille : fûts de 140, contreformes de 70, coupes en pente 0,5 et une seule oblique, celle du slash. OTF, TTF et WOFF2, à télécharger.' },
    en: { title: 'Farquaad', cat: 'Typeface', note: 'A very narrow blackletter, lowercase only, built on a grid: 140-unit stems, 70-unit counters, cuts at a 0.5 slope and a single oblique, the slash\'s. OTF, TTF and WOFF2, to download.' },
  },
  {
    id: 'anneaux', year: '2026', wip: true, kind: 'font', file: '/fonts/anneaux/anneaux.zip',
    font: { family: 'Anneaux', src: '/fonts/anneaux/Anneaux-Regular.woff2', sample: 'anneaux', size: 0.55,
      tip: { fr: 'En capitale, une voyelle s\'allonge.', en: 'Typed as a capital, a vowel stretches out.' } },
    fr: { title: 'Anneaux', cat: 'Fonte', note: 'Une typo de titrage en minuscules, sans une courbe : traits droits et chanfreins sur une grille de modules de 1,25 mm, voyelles longues, chiffres qui montent et qui descendent. TTF et WOFF2, à télécharger.' },
    en: { title: 'Anneaux', cat: 'Typeface', note: 'A lowercase display typeface without a single curve: straight strokes and chamfers on a grid of 1.25 mm modules, long vowels, figures that rise and fall. TTF and WOFF2, to download.' },
  },
  {
    id: 'free-font', year: '2026', wip: true, kind: 'font', file: '/fonts/himare/himare.zip',
    font: { family: 'HIMARE', src: '/fonts/himare/HIMARE.woff2', sample: 'himare',
      alt: { family: 'HIMARE Outline', src: '/fonts/himare/HIMARE-Outline.woff2', label: { fr: 'contour', en: 'outline' } } },
    fr: { title: 'HIMARE', cat: 'Fonte', note: 'Une capitale de titrage horizontale, dessinée sur une grille de modules arrondis, en deux styles : plein et contour. OTF et WOFF2, à télécharger.' },
    en: { title: 'HIMARE', cat: 'Typeface', note: 'A horizontal display typeface drawn on a grid of rounded modules, in two styles: solid and outline. OTF and WOFF2, to download.' },
  },
];
// pièces vides (kind 'slot') masquées tant qu'elles ne sont pas intégrées (décision du 03/11)
export const rooms: Room[] = all.filter((r) => r.kind !== 'slot' && !(r.kind === 'font' && !(r.file && r.font)));

// Apps autonomes (pages complètes dans /public/lab/) : ouvertes dans une fenêtre du bureau,
// sans salle /xx/lab/<id>/. Seule source de vérité pour le bureau, la grille mobile et le compteur du menu.
export type LabApp = {
  id: string;
  year: string;
  src: string;
  w: number; // taille de la fenêtre sur le bureau
  h: number;
  wip?: boolean;  // en travaux : mention « (en travaux) » dans la liste du Lab
  en: { title: string; cat: string };
  fr: { title: string; cat: string };
};

export const labApps: LabApp[] = [
  {
    id: 'heraldry', year: '2025', wip: true, src: '/lab/heraldry/index.html', w: 980, h: 640,
    fr: { title: 'Algorithmic Heraldry', cat: 'Générateur' },
    en: { title: 'Algorithmic Heraldry', cat: 'Generator' },
  },
  {
    id: 'quiz', year: '2026', wip: true, src: '/lab/quiz/index.html', w: 1040, h: 700,
    fr: { title: 'Quiz-O-Matic', cat: 'Jeu' },
    en: { title: 'Quiz-O-Matic', cat: 'Game' },
  },
  {
    id: 'letteroastd', year: '2026', wip: true, src: '/lab/letteroastd/index.html', w: 1000, h: 700,
    fr: { title: 'Letteroastd', cat: 'Test de cinéphilie' },
    en: { title: 'Letteroastd', cat: 'Film-buff test' },
  },
];

// nombre de pièces visibles dans le Lab (salles + apps)
export const labCount = rooms.length + labApps.length;

// Pièces du Lab telles que la page les montre (dans l'ordre) : salles puis applications. href : la pièce ouverte ;
// live : la même, jouée en direct dans son écran du Lab (pages autonomes telles quelles ; salles en mode intégré, ?embed).
export type LabItem = { id: string; title: string; cat: string; href: string; live: string; wip: boolean };
export function labItems(lang: 'fr' | 'en'): LabItem[] {
  return [
    ...rooms.map((r) => {
      const page = r.kind === 'embed' && r.src ? `${r.src}?lang=${lang}` : '';
      return { id: r.id, title: r[lang].title.replace(/^\[|\]$/g, '').replace(/ — .*$/, ''), cat: r[lang].cat, href: page || `/${lang}/lab/${r.id}/`, live: page || `/${lang}/lab/${r.id}/?embed`, wip: !!r.wip };
    }),
    ...labApps.map((a) => ({ id: a.id, title: a[lang].title, cat: a[lang].cat, href: `${a.src}?lang=${lang}`, live: `${a.src}?lang=${lang}`, wip: !!a.wip })),
  ];
}
