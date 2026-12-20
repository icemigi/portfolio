import { defineConfig } from 'astro/config';

// empreinte de mise en ligne (20/12) : chaque build donne des noms de scripts neufs. Deux builds pouvaient produire un même nom
// de fichier au contenu différent ; un navigateur qui gardait l'ancien en cache mélangeait les versions et la page restait
// bloquée sur l'écran de chargement (« does not provide an export »).
const B = Date.now().toString(36);

// Site statique, sans framework client. Langues : /en/ (défaut) et /fr/ ; la racine choisit selon le navigateur.
export default defineConfig({
  // adresse de mise en ligne : nom de domaine (GitHub Pages, domaine personnalisé, servi à la racine)
  site: 'https://kerningkastle.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  // navigation fluide : une page est téléchargée dès que le pointeur survole son lien (ordinateur) ou que le doigt le touche (téléphone),
  // plutôt que toutes les pages visibles d'un coup (coûteux en données sur mobile)
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // barre d'outils de développement d'Astro (pastille en bas, en local seulement) : coupée, elle faussait le regard sur les pages
  devToolbar: { enabled: false },
  // le Lab n'a plus de page (07/12) : ses pièces sont des projets
  redirects: { '/fr/lab/': '/fr/work/', '/en/lab/': '/en/work/' },
  vite: { environments: { client: { build: { rolldownOptions: { output: {
    entryFileNames: (c) => `_astro/${c.name.replace(/[^\w.-]/g, '_')}.${B}.[hash].js`,
    chunkFileNames: (c) => `_astro/${c.name.replace(/[^\w.-]/g, '_')}.${B}.[hash].js`,
  } } } } } },
});
