// Règle de texte des études refaites en showreel (23/11) : un carton d'ouverture et des cartons de chapitre courts, sans note ;
// les images portent le récit. Une étude s'ajoute à SHOWREEL quand elle passe à ce format.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projects } from './projects.ts';

const SHOWREEL = ['kern-outdoor'];
const MAX = 8; // mots par carton
const words = (s: string) => s.replace(/\{[^}]*\}/g, '').split(/\s+/).filter(Boolean).length;

for (const slug of SHOWREEL) test(`${slug} : cartons de ${MAX} mots au plus, sans note`, () => {
  const p = projects.find((x) => x.slug === slug) ?? assert.fail(`${slug} introuvable`);
  for (const lang of ['fr', 'en'] as const) {
    const c = p[lang];
    assert.ok(words(c.lead) <= MAX, `${lang} lead : ${c.lead}`);
    assert.equal(c.note, undefined, `${lang} : note en trop`);
    for (const s of c.sections) {
      assert.ok(words(s.h) <= MAX, `${lang} carton : ${s.h}`);
      assert.equal(s.paras.length, 0, `${lang} « ${s.h} » : note en trop`);
    }
  }
});
