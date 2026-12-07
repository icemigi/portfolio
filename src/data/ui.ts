// Textes d'interface, par langue.
export const languages = ['en', 'fr'] as const;
export type Lang = (typeof languages)[number];

export const ui = {
  en: {
    tagline: 'Type designer + digital creative',
    phrase: 'Type designer + digital creative — Paris & remote',
    nav: { work: 'Work', lab: 'Lab', archive: 'Archive', about: 'About', contact: 'Contact' },
    home: 'kerningkastle — home',
    skip: 'Skip to content',
    services: 'Services',
    more: 'More about me',
    work: 'Work',
    meta: { year: 'Year', context: 'Context', role: 'Role', tools: 'Tools' },
    next: 'Next project',
    nextShort: 'Next',
    opening: 'Opening image',
    visual: 'Visual to come',
    contact: 'Contact',
    elsewhere: 'Elsewhere',
    cv: 'CV >_',
    top: 'Top',
    available: 'Roles & commissions — Paris & remote',
    availShort: 'available — paris & remote',        // bas de l'écran, colonne de l'heure (barre)
    sound: 'sound', light: 'light', dark: 'dark',
    scroll: 'Scroll',
    notFound: 'This page does not exist.',
    backHome: 'Back home',
    note: 'Note',
    prev: 'Previous',
    download: 'Download',
    typeHere: 'Type to try it',
    fileSoon: 'File to come',
    archiveCount: 'Archive',
    close: 'Close',
    wip: '(work in progress)',
  },
  fr: {
    tagline: 'Type designer + créatif digital',
    phrase: 'Type designer + créatif digital — Paris et à distance',
    nav: { work: 'Projets', lab: 'Lab', archive: 'Archive', about: 'À propos', contact: 'Contact' },
    home: 'kerningkastle — accueil',
    skip: 'Aller au contenu',
    services: 'Services',
    more: 'En savoir plus',
    work: 'Projets',
    meta: { year: 'Année', context: 'Contexte', role: 'Rôle', tools: 'Outils' },
    next: 'Projet suivant',
    nextShort: 'Suivant',
    opening: "Image d'ouverture",
    visual: 'Visuel à venir',
    contact: 'Contact',
    elsewhere: 'Ailleurs',
    cv: 'CV >_',
    top: 'Haut',
    available: 'Postes et missions — Paris et à distance',
    availShort: 'disponible — paris et à distance', // bas de l'écran, colonne de l'heure (barre)
    sound: 'son', light: 'clair', dark: 'sombre',
    scroll: 'Défiler',
    notFound: "Cette page n'existe pas.",
    backHome: "Retour à l'accueil",
    note: 'Note',
    prev: 'Précédent',
    download: 'Télécharger',
    typeHere: 'Tape pour essayer',
    fileSoon: 'Fichier à venir',
    archiveCount: 'Archive',
    close: 'Fermer',
    wip: '(en travaux)',
  },
} as const;

export function getLangFromParam(lang?: string): Lang {
  return lang === 'fr' ? 'fr' : 'en';
}

export const pad = (x: number) => String(x).padStart(2, '0');

// Catégories (lettre → libellé)
export const tags = {
  en: { I: 'Identity', T: 'Type', G: 'Generative', W: 'Web', E: 'Editorial', P: 'Print' },
  fr: { I: 'Identité', T: 'Typographie', G: 'Génératif', W: 'Web', E: 'Édition', P: 'Print' },
} as const;
