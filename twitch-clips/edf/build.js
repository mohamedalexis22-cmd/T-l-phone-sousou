const pptxgen = require('pptxgenjs');
const fs = require('fs');
const path = require('path');
const SKILL = '/root/.claude/skills/synced/0d18d9c7-d955-4114-b1cb-2f3041a3c2d2_0febf129-67a6-44b9-926d-1d66e8164c26/pptx';
const { applyTheme } = require(SKILL + '/scripts/apply_theme.js');

const DIR = __dirname;
const P = JSON.parse(fs.readFileSync(path.join(DIR, 'players.json')));
const META = fs.existsSync(path.join(DIR, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'))) : {};
const OUT = process.argv[2] || path.join(DIR, 'Bleus_Euro2028.pptx');

const THEME = {
  name: 'Bleus Euro 2028', headFontFace: 'Arial', bodyFontFace: 'Calibri',
  colors: { dk1: '0B1A3A', lt1: 'FFFFFF', dk2: '13306B', lt2: 'EEF1F7', accent1: 'E1062C', accent2: '2D5BD8', accent3: 'C9A227',
            accent4: '6B7A99', accent5: '9FB3E0', accent6: '1F8A5B', hlink: '2D5BD8', folHlink: '6B7A99' },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Équipe de France : la liste probable pour l\'Euro 2028';
const C = pres.SchemeColor;
const W = 13.333, H = 7.5;

// ---------- layouts
pres.defineSlideMaster({
  title: 'TITRE', background: { color: HEX.dk1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.3, w: 7.6, h: 1.9, fontSize: 44, bold: true, color: C.background1, valign: 'top', align: 'left', fontFace: 'Arial' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.3, w: 7.6, h: 1.2, fontSize: 20, color: C.accent5, valign: 'top', align: 'left' }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'SECTION', background: { color: HEX.dk2 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.6, w: 6.2, h: 1.2, fontSize: 48, bold: true, color: C.background1, valign: 'middle', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.8, w: 6.2, h: 1.0, fontSize: 20, color: C.accent5, valign: 'top', align: 'left' }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5, align: 'right' },
});
pres.defineSlideMaster({
  title: 'CONTENU', background: { color: HEX.lt1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontSize: 36, bold: true, color: C.text1, valign: 'middle', align: 'left' }, text: '' } },
    { text: { text: 'Équipe de France · Euro 2028', options: { x: 0.6, y: 6.95, w: 6, h: 0.3, fontSize: 10, color: C.accent4 } } },
  ],
  slideNumber: { x: 12.1, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent4, align: 'right' },
});
pres.defineSlideMaster({
  title: 'JOUEUR', background: { color: HEX.lt1 },
  objects: [
    { rect: { x: 0, y: 0, w: 4.9, h: H, fill: { color: C.text1 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: 5.5, y: 0.95, w: 7.3, h: 0.9, fontSize: 40, bold: true, color: C.text1, valign: 'middle', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'Équipe de France · Euro 2028', options: { x: 5.5, y: 6.95, w: 6, h: 0.3, fontSize: 10, color: C.accent4, margin: 0 } } },
  ],
  slideNumber: { x: 12.1, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent4, align: 'right' },
});

const initials = (n) => n.split(/[\s-]+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase();
function portrait(slide, p, cx, cy, d, ring) {
  const r = d / 2;
  slide.addShape(pres.shapes.OVAL, { x: cx - r - ring * 2, y: cy - r - ring * 2, w: d + ring * 4, h: d + ring * 4, fill: { color: C.accent1 }, objectName: 'Anneau rouge' });
  slide.addShape(pres.shapes.OVAL, { x: cx - r - ring, y: cy - r - ring, w: d + ring * 2, h: d + ring * 2, fill: { color: C.background1 }, objectName: 'Anneau blanc' });
  const m = META[p.name];
  const sq = m && path.join(DIR, 'sq', m.file);
  if (m && fs.existsSync(sq)) {
    slide.addImage({ path: sq, x: cx - r, y: cy - r, w: d, h: d, rounding: true, altText: `Photo de ${p.name}`, objectName: 'Photo' });
  } else {
    slide.addShape(pres.shapes.OVAL, { x: cx - r, y: cy - r, w: d, h: d, fill: { color: C.accent2 }, objectName: 'Médaillon' });
    slide.addText(initials(p.name), { x: cx - r, y: cy - r, w: d, h: d, align: 'center', valign: 'middle', fontSize: d * 26, bold: true, color: C.background1, isTextBox: true, objectName: 'Initiales' });
  }
}

// ---------- 1. titre
let s = pres.addSlide({ masterName: 'TITRE' });
s.addText('Les 26 Bleus pour l\'Euro 2028', { placeholder: 'title' });
s.addText('La liste probable, joueur par joueur, avec les arguments', { placeholder: 'body' });
// tricolour medallion of the 3 leaders
[['Kylian Mbappé', 10.9, 2.3], ['Mike Maignan', 9.5, 4.6], ['Jules Koundé', 12.0, 4.9]].forEach(([n, x, y], i) => {
  const p = P.find((q) => q.name === n); portrait(s, p, x, y, i === 0 ? 2.4 : 1.6, 0.06);
});
s.addText('Les 3 leaders : Mbappé, Maignan, Koundé', { x: 8.7, y: 6.2, w: 4.3, h: 0.4, fontSize: 12, color: C.accent5, align: 'right', isTextBox: true });
s.addNotes('Présentation de la liste probable des 26 joueurs de l\'équipe de France pour l\'Euro 2028.');

// ---------- 2. la liste en un coup d'oeil
pres.addSection({ title: 'Vue d\'ensemble' });
s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Vue d\'ensemble' });
s.addText('Un groupe de 26 joueurs rajeuni et équilibré', { placeholder: 'title' });
const stats = [['3', 'gardiens'], ['9', 'défenseurs'], ['7', 'milieux'], ['7', 'attaquants']];
stats.forEach(([v, l], i) => {
  const x = 0.6 + i * 3.05;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.6, w: 2.8, h: 1.9, rectRadius: 0.15, fill: { color: C.background2 }, objectName: `Carte ${l}` });
  s.addText(v, { x, y: 1.7, w: 2.8, h: 1.1, fontSize: 60, bold: true, color: C.accent1, align: 'center', fontFace: 'Arial', isTextBox: true });
  s.addText(l, { x, y: 2.8, w: 2.8, h: 0.5, fontSize: 18, color: C.text1, align: 'center', isTextBox: true });
});
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 3.9, w: 5.9, h: 2.7, rectRadius: 0.15, fill: { color: C.text1 }, objectName: 'Carte âge' });
s.addText('25,8 ans', { x: 0.9, y: 4.1, w: 5.4, h: 1.0, fontSize: 48, bold: true, color: C.background1, fontFace: 'Arial', isTextBox: true, margin: 0 });
s.addText('de moyenne d\'âge en juin 2028 : une génération 2003-2006 déjà rodée, encadrée par trois leaders proches de la trentaine', { x: 0.9, y: 5.1, w: 5.4, h: 1.3, fontSize: 16, color: C.accent5, isTextBox: true, margin: 0, valign: 'top' });
s.addText('Les deux choix forts', { x: 7.0, y: 3.9, w: 5.7, h: 0.5, fontSize: 20, bold: true, color: C.text1, isTextBox: true, margin: 0 });
s.addText([
  { text: 'Andy Diouf ', options: { bold: true, color: C.accent1 } }, { text: 'prend la place de Georginio Rutter : il couvre le milieu et le couloir gauche.', options: { breakLine: true } },
  { text: 'Saël Kumbedi ', options: { bold: true, color: C.accent1 } }, { text: 'double Jules Koundé à droite, à la place de Malo Gusto.' },
], { x: 7.0, y: 4.5, w: 5.7, h: 2.1, fontSize: 16, color: C.text1, valign: 'top', paraSpaceAfter: 10, isTextBox: true, margin: 0 });

// ---------- 3. onze probable
s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Vue d\'ensemble' });
s.addText('Le onze probable en 4-3-3', { placeholder: 'title' });
const PX = 0.6, PY = 1.45, PW = 7.4, PH = 5.3;
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: PX, y: PY, w: PW, h: PH, rectRadius: 0.1, fill: { color: C.accent6 }, objectName: 'Terrain' });
s.addShape(pres.shapes.LINE, { x: PX, y: PY + PH / 2, w: PW, h: 0, line: { color: C.background1, width: 1.5, transparency: 40 } });
s.addShape(pres.shapes.OVAL, { x: PX + PW / 2 - 0.7, y: PY + PH / 2 - 0.7, w: 1.4, h: 1.4, fill: { type: 'none' }, line: { color: C.background1, width: 1.5, transparency: 40 } });
const XI = [['Maignan', 0.5, 0.9], ['Koundé', 0.85, 0.72], ['Saliba', 0.62, 0.75], ['Upamecano', 0.38, 0.75], ['Truffert', 0.15, 0.72],
  ['Zaïre-Emery', 0.75, 0.5], ['Tchouaméni', 0.5, 0.56], ['Camavinga', 0.25, 0.5], ['Olise', 0.82, 0.22], ['Mbappé', 0.5, 0.13], ['Barcola', 0.18, 0.22]];
XI.forEach(([n, fx, fy]) => {
  const cx = PX + fx * PW, cy = PY + fy * PH;
  s.addShape(pres.shapes.OVAL, { x: cx - 0.22, y: cy - 0.3, w: 0.44, h: 0.44, fill: { color: C.text1 }, line: { color: C.background1, width: 2 }, objectName: `Pion ${n}` });
  s.addText(n, { x: cx - 0.9, y: cy + 0.15, w: 1.8, h: 0.35, fontSize: 12, bold: true, color: C.background1, align: 'center', isTextBox: true, margin: 0 });
});
s.addText('Les clés du système', { x: 8.5, y: 1.45, w: 4.2, h: 0.5, fontSize: 20, bold: true, color: C.text1, isTextBox: true, margin: 0 });
s.addText([
  { text: 'Charnière Saliba-Upamecano : vitesse et puissance', options: { bullet: true, breakLine: true } },
  { text: 'Tchouaméni en sentinelle, Camavinga et Zaïre-Emery pour l\'intensité', options: { bullet: true, breakLine: true } },
  { text: 'Mbappé en pointe, libéré par Olise et Barcola sur les ailes', options: { bullet: true, breakLine: true } },
  { text: 'Dembélé, Doué, Cherki et Ekitiké pour changer un match en cours', options: { bullet: true } },
], { x: 8.5, y: 2.05, w: 4.2, h: 4.4, fontSize: 16, color: C.text1, valign: 'top', paraSpaceAfter: 12, isTextBox: true });

// ---------- player slides by line
const LINES = [['Gardien', 'Les gardiens', '3 joueurs : un patron et deux jeunes de 23 ans'],
  ['Défenseur', 'Les défenseurs', '9 joueurs : 5 centraux et 4 latéraux'],
  ['Milieu', 'Les milieux', '7 joueurs : du récupérateur au créateur'],
  ['Attaquant', 'Les attaquants', '7 joueurs autour du capitaine Kylian Mbappé']];
for (const [pos, title, sub] of LINES) {
  pres.addSection({ title });
  const group = P.filter((p) => p.pos === pos);
  s = pres.addSlide({ masterName: 'SECTION', sectionTitle: title });
  s.addText(title, { placeholder: 'title' });
  s.addText(sub, { placeholder: 'body' });
  // small portraits grid on the right
  const cols = group.length <= 3 ? group.length : group.length <= 8 ? 4 : 5;
  const d = 1.0, gap = 0.28;
  group.forEach((p, i) => {
    const r = Math.floor(i / cols), c = i % cols;
    const rows = Math.ceil(group.length / cols);
    const x0 = 7.2 + (5.7 - (cols * d + (cols - 1) * gap)) / 2;
    const y0 = (H - (rows * (d + 0.45) - 0.1)) / 2;
    const cx = x0 + c * (d + gap) + d / 2, cy = y0 + r * (d + 0.45) + d / 2;
    portrait(s, p, cx, cy, d, 0.035);
    s.addText(p.name.split(' ').slice(1).join(' '), { x: cx - 0.8, y: cy + d / 2 + 0.05, w: 1.6, h: 0.3, fontSize: 10, color: C.background1, align: 'center', isTextBox: true, margin: 0 });
  });
  for (const p of group) {
    s = pres.addSlide({ masterName: 'JOUEUR', sectionTitle: title });
    s.addText(String(p.n), { x: 0.3, y: 0.2, w: 2, h: 1.0, fontSize: 54, bold: true, color: C.accent5, fontFace: 'Arial', isTextBox: true, margin: 0, objectName: 'Numéro' });
    portrait(s, p, 2.45, 3.55, 3.3, 0.07);
    s.addText(p.pos.toUpperCase(), { x: 5.5, y: 0.55, w: 7.3, h: 0.4, fontSize: 14, bold: true, color: C.accent1, charSpacing: 3, isTextBox: true, margin: 0 });
    s.addText(p.name, { placeholder: 'title' });
    const cards = [['Club', p.club], ['Âge en juin 2028', `${p.age} ans`], ['Rôle', p.role]];
    const cw = [2.3, 1.9, 2.9];
    let x = 5.5;
    cards.forEach(([l, v], i) => {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.1, w: cw[i], h: 1.25, rectRadius: 0.1, fill: { color: C.background2 }, objectName: `Carte ${l}` });
      s.addText(l, { x: x + 0.15, y: 2.18, w: cw[i] - 0.3, h: 0.3, fontSize: 11, color: C.accent4, isTextBox: true, margin: 0 });
      s.addText(v, { x: x + 0.15, y: 2.5, w: cw[i] - 0.3, h: 0.75, fontSize: 15, bold: true, color: C.text1, valign: 'top', isTextBox: true, margin: 0 });
      x += cw[i] + 0.2;
    });
    s.addText('Pourquoi il est dans la liste', { x: 5.5, y: 3.75, w: 7.3, h: 0.45, fontSize: 20, bold: true, color: C.text1, isTextBox: true, margin: 0 });
    s.addText(p.args.map((a, i) => ({ text: a, options: { bullet: { code: '25A0' }, breakLine: i < p.args.length - 1 } })),
      { x: 5.5, y: 4.3, w: 7.3, h: 2.4, fontSize: 18, color: C.text1, valign: 'top', paraSpaceAfter: 14, isTextBox: true, margin: 0 });
    s.addNotes(`${p.name}, ${p.age} ans, ${p.club}. ${p.role}. ${p.args.join(' ')}`);
  }
}

// ---------- equilibre
pres.addSection({ title: 'Conclusion' });
s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Conclusion' });
s.addText('Un groupe prêt à aller au bout', { placeholder: 'title' });
const pts = [['Expérience', 'Maignan, Mbappé et Koundé, proches de la trentaine, encadrent le groupe et connaissent les grands tournois.'],
  ['Jeunesse rodée', 'Zaïre-Emery, Yoro, Jacquet, Kumbedi, Restes, Doué : la génération 2003-2006 a déjà joué au niveau international.'],
  ['Couloir gauche sécurisé', 'Truffert et Bard, plus la polyvalence d\'Andy Diouf déjà testée par Zidane, verrouillent le poste le plus discuté.']];
pts.forEach(([h, t], i) => {
  const x = 0.6 + i * 4.1;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.7, w: 3.8, h: 4.6, rectRadius: 0.15, fill: { color: C.background2 }, objectName: `Carte ${h}` });
  s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: 2.0, w: 0.9, h: 0.9, fill: { color: [C.accent2, C.background1, C.accent1][i] }, line: { color: C.text1, width: 1 } });
  s.addText(String(i + 1), { x: x + 0.35, y: 2.0, w: 0.9, h: 0.9, fontSize: 28, bold: true, color: i === 1 ? C.text1 : C.background1, align: 'center', valign: 'middle', isTextBox: true, margin: 0 });
  s.addText(h, { x: x + 0.35, y: 3.1, w: 3.1, h: 0.5, fontSize: 20, bold: true, color: C.text1, isTextBox: true, margin: 0 });
  s.addText(t, { x: x + 0.35, y: 3.7, w: 3.1, h: 2.4, fontSize: 16, color: C.text1, valign: 'top', isTextBox: true, margin: 0 });
});

// ---------- credits
s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Conclusion' });
s.addText('Crédits photos', { placeholder: 'title' });
const cred = P.filter((p) => META[p.name]).map((p) => { const m = META[p.name]; return `${p.name} : ${m.artist || 'auteur inconnu'}, ${m.license}`; });
const half = Math.ceil(cred.length / 2);
[cred.slice(0, half), cred.slice(half)].forEach((col, i) => {
  s.addText(col.join('\n'), { x: 0.6 + i * 6.2, y: 1.5, w: 6.0, h: 4.9, fontSize: 10, color: C.text1, valign: 'top', isTextBox: true, margin: 0 });
});
s.addText('Photos issues de Wikimedia Commons, recadrées. Les joueurs sans photo libre sont représentés par leurs initiales.', { x: 0.6, y: 6.45, w: 12.1, h: 0.4, fontSize: 10, color: C.accent4, isTextBox: true, margin: 0 });

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('written', OUT);
})();
