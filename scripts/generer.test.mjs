// Tests hors ligne : node --test scripts/generer.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTRES, CARTES, VEDETTE, compteurs, construire, controler, couper, esc, langages } from './generer.mjs';

const depot = { etoiles: 0, forks: 0, pousse: '2026-12-30T20:39:42Z', langages: [{ nom: 'C++', part: 60 }, { nom: 'Python', part: 40 }] };
const donnees = Object.fromEntries([VEDETTE, ...CARTES, ...AUTRES].map((p) => [p.depot, depot]));
const fichiers = construire(donnees, new Date('2026-12-31T12:00:00Z'));

test('les images passent le contrôle : ni script, ni police, ni ressource extérieure', () => {
  controler(fichiers);
  assert.throws(() => controler({ 'x.svg': '<svg><script/></svg>' }));
  assert.throws(() => controler({ 'x.svg': '<svg style="fill:url(https://a.fr/b)"/>' }));
});

test('chaque image citée par le README existe, et aucune ne vient d\'un service tiers', () => {
  const citees = [...fichiers['README.md'].matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(citees.length > 10);
  for (const c of citees) assert.ok(fichiers[c], `${c} manque`);
});

test('chaque image a un texte de remplacement', () => {
  for (const m of fichiers['README.md'].matchAll(/<img [^>]+>/g)) assert.match(m[0], /alt="[^"]{10,}"/);
});

test('langages : HTML et CSS masqués, notebooks comptés en Python', () => {
  assert.deepEqual(langages({ 'Jupyter Notebook': 50, Python: 20, TypeScript: 20, CSS: 10 }), [{ nom: 'Python', part: 70 }, { nom: 'TypeScript', part: 20 }]);
});

test('étoiles et forks absents quand ils sont à zéro', () => {
  assert.equal(compteurs(depot), '');
  assert.equal(compteurs({ etoiles: 3, forks: 1 }), '★ 3  1 fork');
});

test('texte échappé et coupé sans perte', () => {
  assert.equal(esc('a<b>&"'), 'a&lt;b&gt;&amp;&quot;');
  const t = 'un deux trois quatre cinq';
  assert.equal(couper(t, 9).join(' '), t);
});

test('même donnée, même résultat : pas de commit inutile', () => {
  assert.deepEqual(construire(donnees, new Date('2026-12-02T12:00:00Z')), fichiers);
});

test('un dépôt sans langage reconnu ne bloque pas la génération', () => {
  const vides = Object.fromEntries(Object.keys(donnees).map((n) => [n, { ...depot, langages: [] }]));
  assert.match(controler(construire(vides))[`assets/${AUTRES[0].depot}.svg`], />—</);
});
