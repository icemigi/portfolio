// Petites fonctions de texte partagées (études de cas, CV) : une seule définition pour tout le site.

// échappe le texte pour l'insérer en HTML
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// texte riche : chaque aparté {m:…} devient une petite note entre parenthèses, accrochée à son mot, la ponctuation collée
// au mot ; même balisage que l'affiche (Affiche.astro), règle commune dans global.css (.ap-g, .ap-w, .ap-p, .ap)
export const rich = (t: string, cls = 'mono mu') =>
  esc(t).replace(/(\S*)\{m:([^}]+)\}([.,;:!?…»)]*)/g, (_, w, n, p) =>
    `<span class="ap-g"><span class="ap-w">${w}${p ? `<span class="ap-p">${p}</span>` : ''}</span><wbr><span class="ap${cls ? ' ' + cls : ''}">${`(${n})`.split(' ').map((x: string) => `<span class="ap-w">${x}</span>`).join(' ')}</span></span>`);
