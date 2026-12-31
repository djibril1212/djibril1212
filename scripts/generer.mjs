// Génère les images animées et le README du profil, sans dépendance ni service tiers.
// Usage : node scripts/generer.mjs   (GITHUB_TOKEN facultatif, évite la limite de l'API)
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const PROPRIETAIRE = 'djibril1212';

// ---------- Contenu : les textes se changent ici, les chiffres viennent de l'API ----------
export const PROFIL = {
  nom: 'Djibril Abaltou',
  accroche: 'Développeur logiciel',
  langages: ['Java', 'C++', 'Python'],
  lignes: ['En alternance à la Société Générale depuis septembre 2024', 'Mastère Dev Manager Full Stack, EFREI Paris'],
  linkedin: 'https://www.linkedin.com/in/djibrilabaltou',
};

export const VEDETTE = {
  depot: 'brvm-analyzer',
  titre: 'BRVM Daily Analyzer',
  lien: 'https://brvm-analyzer.vercel.app',
  frappe: ["La bourse d'Afrique de l'Ouest", 'dans un tableau de bord : cours,', 'hausses et baisses, secteurs,', 'historique par séance.'],
};

export const CARTES = [
  { depot: 'Vasistas', titre: 'Vasistas', scene: 'telephone', lien: 'https://djibril1212.github.io/Vasistas/',
    texte: "Les agents IA du Mac voient, touchent et écrivent sur un vrai iPhone. Serveur MCP et app Mac." },
  { depot: 'braincode-5g', titre: 'BrainCode 5G', scene: 'antennes',
    texte: "Placer des antennes au moindre coût : solveur C++ et Python. 5e sur 13 au challenge EFREI × Isograd." },
  { depot: 'projet-m1-efrei-maintenance', titre: 'Maintenance prédictive', scene: 'noeuds',
    texte: "Estimer le risque de panne sous 24 h à partir de capteurs. API FastAPI. Projet de M1, EFREI." },
  { depot: 'Projet_Pokemon_TCG_API', titre: 'API de cartes à jouer', scene: 'requetes',
    texte: "API REST Java et Spring Boot : dresseurs, cartes, échanges, combats. Projet d'école à deux." },
];

export const AUTRES = [
  { depot: 'tp-livraisons', titre: 'tp-livraisons',
    texte: "Charger un camion de façon optimale : sac à dos 0/1 en C, comparé à la force brute." },
  { depot: 'TP-Structures-de-donnees', titre: 'TP-Structures-de-donnees',
    texte: 'Tableau dynamique, liste chaînée et table de hachage en C, testés et chronométrés.' },
  { depot: 'EasyBooking', titre: 'EasyBooking',
    texte: "Réservation de salles de réunion, sans chevauchement. Projet d'école à deux." },
];

export const CONTRIBUTION = {
  titre: 'Contribution à Orbit', lien: 'https://github.com/ashhart/Orbit/pull/2', etiquette: 'Swift',
  texte: "Proposition de déverrouillage du Mac depuis l'iPhone. PR #2 fermée. Le mainteneur a repris le réveil de l'écran.",
};

// ---------- Outils ----------
const C = { encre: '#121A2B', trait: '#2B3754', papier: '#FBF7EF', doux: '#B4BED3', ambre: '#F5B83D', bleu: '#2F5BEA', corail: '#E8593C', prune: '#5B3A9B', canard: '#0B7A75', menthe: '#6FE3C1' };
const COULEURS = { Java: '#F0913A', 'C++': '#F56C9B', Python: '#5AA2E0', C: '#A9B4C6', Swift: '#FF7A55', TypeScript: '#5B9BEF', 'Objective-C': '#7FA8FF', Shell: '#8FE07A', SQL: '#E3C15A' };
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
const MASQUES = new Set(['HTML', 'CSS', 'Makefile', 'Dockerfile', 'JavaScript', 'Shell']);
const RENOMMES = { 'Jupyter Notebook': 'Python', PLpgSQL: 'SQL' };

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function couper(texte, max) {
  const lignes = [''];
  for (const mot of texte.split(' ')) {
    const der = lignes.at(-1);
    if (der && der.length + 1 + mot.length > max) lignes.push(mot);
    else lignes[lignes.length - 1] = der ? `${der} ${mot}` : mot;
  }
  return lignes;
}

export const dateFr = (iso, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'Europe/Paris' }).format(new Date(iso));

/** Langages triés par volume de code, en pourcentage du dépôt entier. */
export function langages(octets) {
  const total = Object.values(octets).reduce((a, b) => a + b, 0) || 1;
  const somme = {};
  for (const [nom, n] of Object.entries(octets)) {
    if (MASQUES.has(nom)) continue;
    const cle = RENOMMES[nom] ?? nom;
    somme[cle] = (somme[cle] ?? 0) + n;
  }
  return Object.entries(somme).map(([nom, n]) => ({ nom, part: Math.round((n / total) * 100) }))
    .sort((a, b) => b.part - a.part).filter((l) => l.part >= 1).slice(0, 3);
}

const txt = (x, y, s, { t = 16, g = 400, c = C.papier, f = SANS, a = 'start', plus = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${f}" font-size="${t}" font-weight="${g}" fill="${c}" text-anchor="${a}"${plus}>${esc(s)}</text>`;

const bloc = (x, y, lignes, pas, o) => lignes.map((l, i) => txt(x, y + i * pas, l, o)).join('');

const fleche = (x, y, c) => `<path d="M${x} ${y + 10}l10-10m-8 0h8v8" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

// Marge transparente sous chaque image : les cartes ne se touchent pas sur la page.
const MARGE = 12;

// Sans animation (réglage « réduire les animations »), chaque image montre son état final complet.
const svg = (l, h, titre, css, corps) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h + MARGE}" width="${l}" height="${h + MARGE}" role="img" aria-label="${esc(titre)}">
<title>${esc(titre)}</title>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.mobile{display:none}}</style>
<clipPath id="cadre"><rect width="${l}" height="${h}" rx="18"/></clipPath>
<g clip-path="url(#cadre)">${corps}</g>
<rect x=".75" y=".75" width="${l - 1.5}" height="${h - 1.5}" rx="17.3" fill="none" stroke="${C.trait}" stroke-width="1.5"/>
</svg>
`;

const pastilles = (x, y, langs, t = 14) => {
  let cx = x;
  return langs.map(({ nom }) => {
    const s = `<circle cx="${cx + 5}" cy="${y - t * 0.34}" r="5" fill="${COULEURS[nom] ?? C.doux}"/>${txt(cx + 16, y, nom, { t, c: C.doux })}`;
    cx += 16 + nom.length * t * 0.58 + 14;
    return s;
  }).join('');
};

/** Étoiles et forks n'apparaissent que s'il y en a. */
export const compteurs = (d) => [d.etoiles && `★ ${d.etoiles}`, d.forks && `${d.forks} fork${d.forks > 1 ? 's' : ''}`].filter(Boolean).join('  ');

// ---------- Bandeau ----------
const COURS = [34, 46, 40, 58, 52, 70, 63, 84, 76, 98, 90, 112, 104, 128];

function bougies(x, base, pas, ech) {
  const pts = COURS.map((v, i) => [x + i * pas, base - v * ech]);
  const corps = pts.map(([cx, cy], i) => {
    const hausse = i === 0 || COURS[i] > COURS[i - 1];
    const h = (14 + ((i * 7) % 13)) * ech;
    return `<g class="b" style="animation-delay:${(i * 0.09).toFixed(2)}s"><path d="M${cx} ${cy - h * 0.95}V${cy + h * 0.95}" stroke="${hausse ? C.menthe : C.corail}" stroke-width="1.6"/><rect x="${cx - pas * 0.28}" y="${cy - h / 2}" width="${pas * 0.56}" height="${h}" rx="2" fill="${hausse ? C.menthe : C.corail}"/></g>`;
  }).join('');
  const trace = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a} ${(b - 26 * ech).toFixed(1)}`).join('');
  const [fx, fy] = [pts.at(-1)[0], pts.at(-1)[1] - 26 * ech];
  return `${corps}<path class="t" pathLength="100" d="${trace}" fill="none" stroke="${C.ambre}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${fx}" cy="${fy}" r="5" fill="${C.ambre}"/><circle class="p" style="transform-origin:${fx}px ${fy}px" cx="${fx}" cy="${fy}" r="5" fill="none" stroke="${C.ambre}" stroke-width="2"/>`;
}

const CSS_BANDEAU = `.b{transform-box:fill-box;transform-origin:50% 100%;animation:b 9s cubic-bezier(.2,.8,.2,1) infinite both}@keyframes b{0%{transform:scaleY(0);opacity:0}7%,94%{transform:none;opacity:1}100%{transform:none;opacity:0}}.t{stroke-dasharray:100;animation:t 9s ease-in-out infinite}@keyframes t{0%,8%{stroke-dashoffset:100;opacity:1}34%,94%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}.p{animation:p 1.8s ease-out infinite}@keyframes p{from{transform:scale(1);opacity:.9}to{transform:scale(3.6);opacity:0}}`;

const grille = (l, h, pas) => `<path d="${Array.from({ length: Math.ceil(h / pas) }, (_, i) => `M0 ${i * pas + 0.5}H${l}`).join('')}${Array.from({ length: Math.ceil(l / pas) }, (_, i) => `M${i * pas + 0.5} 0V${h}`).join('')}" stroke="#FFFFFF" stroke-opacity=".045"/>`;

function bandeau(mobile) {
  const p = PROFIL;
  const desc = `${p.nom}, ${p.accroche.toLowerCase()}. ${p.langages.join(', ')}. ${p.lignes.join('. ')}.`;
  if (mobile) {
    const infos = p.lignes.flatMap((l) => couper(l, 38));
    const h = 301 + (infos.length - 1) * 22 + 28;
    return svg(360, h, desc, CSS_BANDEAU, `<rect width="360" height="${h}" fill="${C.encre}"/>${grille(360, h, 30)}${bougies(36, 150, 22, 0.8)}${txt(24, 214, p.nom, { t: 34, g: 800 })}${txt(24, 243, p.accroche, { t: 19, g: 600, c: C.ambre })}${txt(24, 270, p.langages.join('  ·  '), { t: 17, g: 600 })}${bloc(24, 301, infos, 22, { t: 15.5, c: C.doux })}`);
  }
  return svg(840, 256, desc, CSS_BANDEAU, `<rect width="840" height="256" fill="${C.encre}"/>${grille(840, 256, 32)}${bougies(530, 208, 21, 1.05)}${txt(36, 86, p.nom, { t: 46, g: 800 })}${txt(36, 122, p.accroche, { t: 22, g: 600, c: C.ambre })}${txt(36, 153, p.langages.join('  ·  '), { t: 19, g: 600 })}${bloc(36, 194, p.lignes, 25, { t: 16.5, c: C.doux })}`);
}

// ---------- Lien ----------
function lien(mobile) {
  const l = mobile ? 360 : 840;
  return svg(l, 72, 'Mon profil LinkedIn', `.f{animation:f 2.6s ease-in-out infinite}@keyframes f{0%,60%,100%{transform:none}80%{transform:translate(4px,-4px)}}`,
    `<rect width="${l}" height="72" fill="${C.encre}"/><rect x="18" y="16" width="40" height="40" rx="10" fill="${C.ambre}"/>${txt(38, 43, 'in', { t: 21, g: 800, c: C.encre, a: 'middle' })}${txt(74, 33, 'LinkedIn', { t: 17, g: 700 })}${txt(74, 54, 'linkedin.com/in/djibrilabaltou', { t: 14.5, c: C.doux })}<g class="f">${fleche(l - 38, 31, C.papier)}</g>`);
}

// ---------- Projet vedette ----------
function vedette(d, mobile) {
  const v = VEDETTE;
  const l = mobile ? 360 : 840, h = mobile ? 452 : 356;
  const fen = mobile ? { x: 18, y: 18, l: 324, h: 314 } : { x: 40, y: 28, l: 760, h: 232 };
  const t = mobile ? 14.5 : 20, pas = mobile ? 28 : 35, x0 = fen.x + (mobile ? 16 : 26), y0 = fen.y + (mobile ? 66 : 74);
  const n = v.frappe.length, duree = 13;
  let css = '';
  const lignes = v.frappe.map((s, i) => {
    const larg = s.length * t * 0.6, y = y0 + i * pas;
    const a = 3 + i * 11, b = a + 10.5;
    css += `.c${i}{transform:translateX(${larg + 14}px);opacity:0;animation:c${i} ${duree}s infinite}@keyframes c${i}{0%{transform:none;opacity:1;animation-timing-function:step-end}${a}%{transform:none;opacity:1;animation-timing-function:steps(${s.length},end)}${b}%{transform:translateX(${larg.toFixed(1)}px);opacity:1;animation-timing-function:step-end}${(b + 0.4).toFixed(1)}%,97%{transform:translateX(${larg.toFixed(1)}px);opacity:0}100%{transform:none;opacity:1}}`;
    css += `.k${i}{opacity:0;animation:k${i} ${duree}s step-end infinite}@keyframes k${i}{0%{opacity:0}${a}%{opacity:1}${i === n - 1 ? 97 : b}%{opacity:0}}`;
    return `${txt(x0, y, s, { t, f: MONO, g: 500, plus: ` textLength="${larg.toFixed(1)}"` })}<g class="c${i}"><rect x="${x0 - 1}" y="${y - t}" width="${larg + 6}" height="${t * 1.4}" fill="${C.encre}"/><rect class="k${i}" x="${x0}" y="${y - t * 0.86}" width="${t * 0.5}" height="${t * 1.1}" fill="${C.ambre}"/></g>`;
  }).join('');
  css += `.g{transform-origin:0 50%;transform-box:fill-box;animation:g 13s cubic-bezier(.2,.8,.2,1) infinite}@keyframes g{0%{transform:scaleX(0)}12%,100%{transform:none}}.o{transform-box:fill-box;transform-origin:50% 100%;animation:o 3.4s ease-in-out infinite alternate}@keyframes o{from{transform:scaleY(.45)}to{transform:none}}`;
  const jx = mobile ? x0 : 560, jy = mobile ? fen.y + 194 : fen.y + 66, jl = mobile ? 292 : 206;
  const jauges = d.langages.map((g, i) => {
    const y = jy + i * (mobile ? 38 : 46);
    return `${txt(jx, y, g.nom, { t: 15, g: 600 })}${txt(jx + jl, y, `${g.part} %`, { t: 14, c: C.doux, a: 'end' })}<rect x="${jx}" y="${y + 9}" width="${jl}" height="7" rx="3.5" fill="${C.trait}"/><rect class="g" x="${jx}" y="${y + 9}" width="${Math.max(7, (jl * g.part) / 100).toFixed(1)}" height="7" rx="3.5" fill="${COULEURS[g.nom] ?? C.doux}"/>`;
  }).join('');
  const barres = Array.from({ length: mobile ? 18 : 42 }, (_, i) => {
    const hb = 16 + ((i * 37) % 48);
    return `<rect class="o" style="animation-delay:-${((i * 0.37) % 3.4).toFixed(2)}s" x="${i * 20 + 3}" y="${h - 84 - hb}" width="13" height="${hb}" rx="3" fill="#D99A1C"/>`;
  }).join('');
  const separe = mobile ? `<path d="M${x0} ${fen.y + 168}h292" stroke="${C.trait}"/>` : `<path d="M532 ${fen.y + 44}V${fen.y + fen.h - 20}" stroke="${C.trait}"/>`;
  const infos = [`dernier push le ${dateFr(d.pousse)}`, compteurs(d)].filter(Boolean).join('  ·  ');
  return svg(l, h, `${v.titre}. ${v.frappe.join(' ')}`, css, `<rect width="${l}" height="${h}" fill="${C.ambre}"/>${barres}<rect x="${fen.x}" y="${fen.y}" width="${fen.l}" height="${fen.h}" rx="14" fill="${C.encre}"/><circle cx="${fen.x + 20}" cy="${fen.y + 20}" r="4.5" fill="${C.corail}"/><circle cx="${fen.x + 35}" cy="${fen.y + 20}" r="4.5" fill="${C.ambre}"/><circle cx="${fen.x + 50}" cy="${fen.y + 20}" r="4.5" fill="${C.menthe}"/>${lignes}${separe}${jauges}<rect y="${h - 84}" width="${l}" height="84" fill="${C.encre}"/>${txt(24, h - 48, v.titre, { t: mobile ? 20 : 23, g: 700 })}${txt(24, h - 23, infos, { t: 14.5, c: C.doux })}${mobile ? fleche(l - 38, h - 60, C.ambre) : `<rect x="${l - 194}" y="${h - 62}" width="170" height="40" rx="20" fill="${C.ambre}"/>${txt(l - 176, h - 36, 'Ouvrir le site', { t: 16, g: 700, c: C.encre })}${fleche(l - 54, h - 47, C.encre)}`}`);
}

// ---------- Scènes des petites cartes (412 x 196) ----------
const SCENES = {
  telephone: () => {
    const apps = Array.from({ length: 12 }, (_, i) => `<rect x="${256 + (i % 3) * 29}" y="${44 + Math.floor(i / 3) * 31}" width="21" height="21" rx="6" fill="${[C.ambre, C.papier, C.menthe, '#8FB0FF', C.corail][(i * 3) % 5]}"/>`).join('');
    const touche = (x, y, d) => `<circle class="r" style="transform-origin:${x}px ${y}px;animation-delay:${d}s" cx="${x}" cy="${y}" r="26" fill="none" stroke="#FFF" stroke-width="3"/><circle class="q" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="8" fill="#FFF"/>`;
    return { fond: C.bleu, css: `.r{opacity:0;animation:r 4.5s ease-out infinite}@keyframes r{0%{transform:scale(.2);opacity:0}4%{opacity:1}26%,100%{transform:scale(1.25);opacity:0}}.q{opacity:0;animation:q 4.5s infinite}@keyframes q{0%{opacity:0}3%,14%{opacity:.95}22%,100%{opacity:0}}.d{stroke-dasharray:2 12;animation:d 1s linear infinite}@keyframes d{to{stroke-dashoffset:-14}}`,
      corps: `<path class="d" d="M158 98H238" stroke="#FFF" stroke-width="4" stroke-linecap="round"/><rect x="36" y="52" width="122" height="80" rx="9" fill="${C.encre}"/><path d="M24 140h146l-9 12H33z" fill="${C.papier}"/>${txt(50, 84, 'phone_tap', { t: 15, f: MONO, c: C.menthe })}${txt(50, 108, 'phone_type', { t: 15, f: MONO, c: C.ambre })}<rect x="240" y="16" width="111" height="230" rx="20" fill="${C.encre}" stroke="${C.papier}" stroke-width="3"/><rect x="278" y="25" width="35" height="8" rx="4" fill="${C.papier}"/>${apps}${touche(266, 85.5, 0)}${touche(324, 54.5, 1.5)}${touche(295, 147.5, 3)}` };
  },
  antennes: () => {
    const bat = Array.from({ length: 60 }, (_, i) => {
      const x = 14 + (i % 12) * 33 + ((i * 5) % 9), y = 14 + Math.floor(i / 12) * 38 + ((i * 7) % 11);
      return `<rect x="${x}" y="${y}" width="${10 + (i * 3) % 8}" height="${10 + (i * 5) % 9}" rx="2.5" fill="#FFF" opacity="${0.22 + ((i * 11) % 5) * 0.09}"/>`;
    }).join('');
    const ant = (x, y, r, c, d) => `${[0, 1, 2].map((k) => `<circle class="w" style="transform-origin:${x}px ${y}px;animation-delay:${(d + k * 1.2).toFixed(1)}s" cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-width="2"/>`).join('')}<path d="M${x - 9} ${y + 22}L${x} ${y - 6}L${x + 9} ${y + 22}M${x - 5} ${y + 11}h10" stroke="#FFF" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="${y - 8}" r="5.5" fill="${c}"/>`;
    return { fond: C.canard, css: `.w{opacity:.45;animation:w 3.6s linear infinite both}@keyframes w{0%{transform:scale(.08);opacity:1}100%{transform:scale(1);opacity:0}}`,
      corps: `${bat}${ant(96, 78, 82, C.ambre, 0)}${ant(222, 124, 66, C.papier, -1.3)}${ant(328, 74, 84, C.menthe, -2.2)}` };
  },
  noeuds: () => {
    const src = [['vibration', 36], ['température', 78], ['pression', 120], ['courant', 162]];
    const fils = src.map(([, y]) => `M126 ${y}C168 ${y} 160 98 196 98`);
    const points = fils.map((p, i) => `<circle class="mobile" r="5" fill="${C.ambre}"><animateMotion dur="2.8s" begin="-${(i * 0.7).toFixed(1)}s" repeatCount="indefinite" path="${p}"/></circle>`).join('');
    return { fond: C.prune, css: `.m{transform-origin:226px 98px;animation:m 1.4s ease-in-out infinite alternate}@keyframes m{from{transform:scale(.93)}to{transform:scale(1.05)}}.j{stroke-dasharray:75 100;animation:j 5.6s ease-in-out infinite alternate}@keyframes j{from{stroke-dasharray:12 100}to{stroke-dasharray:88 100}}`,
      corps: `<path d="${fils.join('')}M256 98H296" stroke="#FFF" stroke-opacity=".5" stroke-width="2.4" fill="none"/>${points}<circle class="mobile" r="5" fill="${C.menthe}"><animateMotion dur="1.4s" repeatCount="indefinite" path="M256 98H296"/></circle>${src.map(([n, y]) => `<rect x="18" y="${y - 15}" width="108" height="30" rx="15" fill="${C.encre}"/>${txt(72, y + 5, n, { t: 14.5, a: 'middle' })}`).join('')}<g class="m"><circle cx="226" cy="98" r="31" fill="${C.ambre}"/><path d="M212 108l9-13 9 8 11-17" fill="none" stroke="${C.encre}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M300 114a42 42 0 0 1 84 0" fill="none" stroke="${C.encre}" stroke-width="12" stroke-linecap="round"/><path class="j" pathLength="100" d="M300 114a42 42 0 0 1 84 0" fill="none" stroke="${C.menthe}" stroke-width="12"/>${txt(342, 142, 'risque', { t: 15, g: 700, a: 'middle' })}${txt(342, 161, 'sous 24 h', { t: 14.5, a: 'middle' })}` };
  },
  requetes: () => {
    const r = [['GET', '/dresseurs', C.menthe], ['GET', '/api/cartes', C.menthe], ['POST', '/api/combat', C.ambre]];
    return { fond: C.corail, css: `.l{animation:l 8s cubic-bezier(.2,.8,.2,1) infinite both}@keyframes l{0%{transform:translateX(-380px)}9%,92%{transform:none}100%{transform:translateX(420px)}}.v{transform-box:fill-box;transform-origin:center;animation:v 8s infinite both}@keyframes v{0%,14%{transform:scale(0)}18%{transform:scale(1.25)}21%,100%{transform:none}}`,
      corps: r.map(([m, u, c], i) => { const y = 24 + i * 52; const d = `style="animation-delay:${i * 0.55}s"`;
        return `<g class="l" ${d}><rect x="26" y="${y}" width="360" height="42" rx="11" fill="${C.encre}"/><rect x="35" y="${y + 9}" width="54" height="24" rx="6" fill="${c}"/>${txt(62, y + 26, m, { t: 13.5, g: 800, c: C.encre, a: 'middle' })}${txt(102, y + 27, u, { t: 15.5, f: MONO })}<g class="v" ${d}><circle cx="362" cy="${y + 21}" r="11" fill="${C.menthe}"/><path d="M357 ${y + 21}l4 4 7-8" fill="none" stroke="${C.encre}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></g>`; }).join('') };
  },
};

function carte(c, d) {
  const s = SCENES[c.scene]();
  const nb = compteurs(d);
  return svg(412, 370, `${c.titre}. ${c.texte}`, s.css, `<rect width="412" height="370" fill="${s.fond}"/>${s.corps}<rect y="196" width="412" height="174" fill="${C.encre}"/>${txt(20, 230, c.titre, { t: 21, g: 700 })}${nb ? txt(362, 229, nb, { t: 14, c: C.ambre, a: 'end' }) : ''}${fleche(378, 216, C.papier)}${bloc(20, 257, couper(c.texte, 46), 21.5, { t: 16, c: '#D5DBE8' })}${pastilles(20, 350, d.langages)}${txt(392, 350, dateFr(d.pousse), { t: 14, c: C.doux, a: 'end' })}`);
}

// ---------- Autres projets ----------
function rangee(a, etiquette, droite, mobile, rang) {
  const l = mobile ? 360 : 840;
  const lignes = couper(a.texte, mobile ? 42 : 96);
  const h = mobile ? 74 + lignes.length * 20 + 14 : 58 + lignes.length * 20;
  const css = `.e{animation:e 4.8s ease-in-out ${rang * 0.6}s infinite}@keyframes e{0%,30%,100%{transform:none}12%{transform:translateY(-5px)}}`;
  const badge = `<g class="e"><rect x="18" y="19" width="40" height="40" rx="10" fill="${COULEURS[etiquette] ?? C.doux}"/>${txt(39, 45, ({ TypeScript: 'TS', Swift: 'Sw' })[etiquette] ?? etiquette, { t: 18, g: 800, c: C.encre, a: 'middle' })}</g>`;
  const corps = mobile
    ? `${txt(72, 37, a.titre, { t: 17, g: 700 })}${txt(72, 57, droite, { t: 14, c: C.ambre })}${bloc(18, 84, lignes, 20, { t: 15, c: C.doux })}`
    : `${txt(74, 35, a.titre, { t: 17.5, g: 700 })}${bloc(74, 58, lignes, 20, { t: 15, c: C.doux })}${txt(816, 35, droite, { t: 14, c: C.ambre, a: 'end' })}`;
  return svg(l, h, `${a.titre}. ${a.texte}`, css, `<rect width="${l}" height="${h}" fill="${C.encre}"/>${badge}${corps}`);
}

// ---------- API GitHub ----------
async function api(chemin) {
  const entetes = { Accept: 'application/vnd.github+json', 'User-Agent': 'profil-readme' };
  if (process.env.GITHUB_TOKEN) entetes.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const rep = await fetch(`https://api.github.com${chemin}`, { headers: entetes, signal: AbortSignal.timeout(20000) });
  if (!rep.ok) throw new Error(`API GitHub ${rep.status} sur ${chemin}`);
  return rep.json();
}

async function lireDepot(nom) {
  const [r, octets] = await Promise.all([api(`/repos/${PROPRIETAIRE}/${nom}`), api(`/repos/${PROPRIETAIRE}/${nom}/languages`)]);
  if (r.private || r.fork) throw new Error(`${nom} est privé ou un fork : il ne va pas sur la page`);
  return { etoiles: r.stargazers_count, forks: r.forks_count, pousse: r.pushed_at, langages: langages(octets) };
}

// ---------- Fichiers ----------
const image = (nom, alt, url, mobile) => {
  const img = `<img src="assets/${nom}.svg" alt="${esc(alt)}" width="${mobile ? 840 : 417}">`;
  const cadre = mobile ? `<picture><source media="(max-width: 600px)" srcset="assets/${nom}-mobile.svg">${img}</picture>` : img;
  return url ? `<a href="${url}">${cadre}</a>` : cadre;
};

export function construire(donnees, maintenant = new Date()) {
  const f = {};
  const double = (nom, rendu) => { f[`assets/${nom}.svg`] = rendu(false); f[`assets/${nom}-mobile.svg`] = rendu(true); };
  const depot = (nom) => `https://github.com/${PROPRIETAIRE}/${nom}`;
  double('bandeau', bandeau);
  double('linkedin', lien);
  double('vedette', (m) => vedette(donnees[VEDETTE.depot], m));
  for (const c of CARTES) f[`assets/${c.depot}.svg`] = carte(c, donnees[c.depot]);
  AUTRES.forEach((a, i) => double(a.depot, (m) => rangee(a, donnees[a.depot].langages[0]?.nom ?? '—', [compteurs(donnees[a.depot]), dateFr(donnees[a.depot].pousse)].filter(Boolean).join('  ·  '), m, i)));
  double('contribution', (m) => rangee(CONTRIBUTION, CONTRIBUTION.etiquette, 'open source', m, AUTRES.length));

  const mois = dateFr(maintenant, { month: 'long', year: 'numeric' });
  f['README.md'] = `<!-- Fichier généré par scripts/generer.mjs : modifier les textes là-bas, pas ici. -->
<p align="center">
${image('bandeau', `${PROFIL.nom}, ${PROFIL.accroche.toLowerCase()} : ${PROFIL.langages.join(', ')}. ${PROFIL.lignes.join('. ')}.`, `https://github.com/${PROPRIETAIRE}`, true)}
${image('linkedin', 'LinkedIn : linkedin.com/in/djibrilabaltou', PROFIL.linkedin, true)}
</p>

## Projets

<p align="center">
${image('vedette', `${VEDETTE.titre} : ${VEDETTE.frappe.join(' ')}`, VEDETTE.lien, true)}
${CARTES.map((c) => image(c.depot, `${c.titre} : ${c.texte}`, c.lien ?? depot(c.depot), false)).join('\n')}
</p>

## Autres projets

<p align="center">
${AUTRES.map((a) => image(a.depot, `${a.titre} : ${a.texte}`, depot(a.depot), true)).join('\n')}
${image('contribution', `${CONTRIBUTION.titre} : ${CONTRIBUTION.texte}`, CONTRIBUTION.lien, true)}
</p>

<p align="center"><sub>Page dessinée par <a href="scripts/generer.mjs">un script de ce dépôt</a>, à jour en ${mois}.</sub></p>
`;
  return f;
}

/** Refuse d'écrire une image qui contiendrait un script ou chargerait quelque chose d'extérieur. */
export function controler(fichiers) {
  for (const [nom, contenu] of Object.entries(fichiers)) {
    if (/undefined|NaN|\[object/.test(contenu)) throw new Error(`${nom} : valeur manquante`);
    if (!nom.endsWith('.svg')) continue;
    if (/<script|<foreignObject|<image|@import|@font-face|\son\w+=|href=/i.test(contenu)) throw new Error(`${nom} : contenu interdit`);
    if (/https?:|url\((?!#)/.test(contenu.replace('http://www.w3.org/2000/svg', ''))) throw new Error(`${nom} : ressource extérieure`);
  }
  return fichiers;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const noms = [VEDETTE, ...CARTES, ...AUTRES].map((p) => p.depot);
  const donnees = Object.fromEntries(await Promise.all(noms.map(async (n) => [n, await lireDepot(n)])));
  const fichiers = controler(construire(donnees));
  await mkdir('assets', { recursive: true });
  await Promise.all(Object.entries(fichiers).map(([nom, contenu]) => writeFile(nom, contenu)));
  console.log(`${Object.keys(fichiers).length} fichiers écrits`);
}
