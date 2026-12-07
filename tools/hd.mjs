// Images en haute définition depuis leurs originaux (07/12) : node tools/hd.mjs
// Chaque image publiée listée ici est refaite depuis son fichier source, à la largeur donnée (jamais agrandie), en WebP de
// haute qualité (transparence intacte). Même cadrage que l'image remplacée (vérifié), donc les proportions écrites dans les
// données (likes.ts…) restent justes. Relancer ensuite tools/avif.mjs pour les versions AVIF.
import sharp from 'sharp';
const A = '/Users/kerningkastle/Desktop/Portfolio/assets/';
const K = "/Users/kerningkastle/Desktop/Réseaux sociaux/Kern Outdoor — Compte Instagram rando/";
export const HD = {
  'likes/fixie.webp': [A + 'velo.png', 1800],
  'likes/plane.webp': [A + 'plane.png', 2400],
  'likes/basque.webp': [A + 'basque.png', 1800],
  'likes/hold-1.webp': [K + "Logo et charte graphique/Prise d'escalade orange Kern.png", 1800],
  'seal-wax-900.webp': [A + 'wax_seal.png', 900],
  'work/kern-outdoor/fil-apres-1568.webp': [K + 'Avant-après du profil (étude de cas)/Feed — après.png', 1568],
  'work/kern-outdoor/fil-entete-1568.webp': [K + 'Avant-après du profil (étude de cas)/Profil mobile — en-tête.png', 1568],
};
if (import.meta.url === `file://${process.argv[1]}`) for (const [out, [src, width]] of Object.entries(HD)) {
  const info = await sharp(src).resize({ width, kernel: 'lanczos3', withoutEnlargement: true }).webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: true }).toFile('public/' + out);
  console.log(`${info.width}×${info.height}`.padEnd(11), out);
}
