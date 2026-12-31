// Collects what the framing studio artifact needs into a new folder: node tools/framing-studio/build.js <out folder>
'use strict';
const fs = require('fs'), path = require('path'), D = require('../../src/cards'), out = process.argv[2], root = path.join(__dirname, '../..'), pic = f => path.join(root, 'public/img', f);
fs.mkdirSync(path.join(out, 'img'), { recursive: true }); fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
const a = D.art(), F = D.frames(), rank = c => D.RANKS.find(r => c.power >= r.min).id, clsId = c => c.cls && c.cls.toLowerCase().replace(' ', '-');
const copy = (from, name) => { const to = name + path.extname(from); fs.copyFileSync(pic(from), path.join(out, 'img', to)); return to; };
const base = c => ({ name: c.name, short: c.short || c.name, cost: c.cost, power: c.power, rank: rank(c), metal: c.token ? 'none' : c.metal, cls: clsId(c), color: c.color || D.CLASSES[c.cls] });
const list = D.CARDS.slice().sort((x, y) => x.no - y.no).filter(c => a.cards[c.id].face && a.cards[c.id].full).map(c => ({ id: c.id, ...base(c), style: c.style, kind: 'Cards', img: copy(a.cards[c.id].face, c.id + '-s'), full: copy(a.cards[c.id].full, c.id + '-f'), frame: F[c.id] }));
for (const c of [...D.TOKENS, ...D.FORMS]) for (const f of a.cards[c.id].summons || []) { const id = D.spriteId(f); list.push({ id, ...base(c), kind: 'Summons', sprite: 1, file: path.basename(f, path.extname(f)), img: copy(f, id), frame: F[id] }); }
for (const s of D.STAGES) if (a.stages[s.id].scene) list.push({ id: 'stage-' + s.id, name: s.name, text: s.text, mission: s.tier === 'mission' ? 1 : 0, kind: 'Locations', stage: 1, a: s.a, b: s.b, cost: null, img: copy(a.stages[s.id].scene, 'stage-' + s.id), frame: F['stage-' + s.id] });
for (const k of Object.keys(D.CLASSES)) copy('classes/' + k.toLowerCase() + '.webp', 'cls-' + k.toLowerCase().replace(' ', '-'));
fs.writeFileSync(path.join(out, 'cards.json'), '[\n' + list.map(c => JSON.stringify(c)).join(',\n') + '\n]\n');
for (const f of ['cinzel-latin-800-normal', 'barlow-condensed-latin-700-normal', 'barlow-condensed-latin-800-normal', 'barlow-latin-500-normal', 'barlow-latin-700-normal']) fs.copyFileSync(path.join(root, 'public/fonts', f + '.woff2'), path.join(out, 'fonts', f + '.woff2'));
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(out, 'index.html'));
console.log(list.length, 'pictures to frame');
