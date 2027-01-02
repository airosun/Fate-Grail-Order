// Builds the effects gallery: node tools/effects-gallery/build.js <output folder>
// It copies the game's own public/fx.js, so the gallery always plays exactly what the game plays.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), D = require('../../src/cards');
const out = process.argv[2], root = path.join(__dirname, '../..'), pub = path.join(root, 'public'); if (!out) throw new Error('Give an output folder.');
for (const d of ['img', 'fonts']) fs.mkdirSync(path.join(out, d), { recursive: true });
const code = fs.readFileSync(path.join(pub, 'fx.js'), 'utf8'), box = {}; vm.runInNewContext(code.slice(0, code.indexOf('const calm')) + '\nout.FX = FX;', { out: box }); const FX = box.FX;
const art = D.art(), SHARED = { move: 'Moving a card', transform: 'Transforming', release: 'True Name revealed', gain: 'Gaining Power', fizz: 'NP fails or is blocked', crush: 'Destroyed' };
const BOARD = [['b-call', 'NP name', 'Shows over a card when it uses its NP'], ['b-num', 'Power change', 'The number that floats up when Power changes'], ['b-break', 'Card breaking', 'A card being destroyed'], ['b-flip', 'Card flipping', 'A card turning face up'], ['b-turn', 'New turn', 'The banner at the start of a turn'], ['b-final', 'Final Turn', 'The banner on turn 6']];
const list = [];
for (const c of D.CARDS) if (FX[c.id]) { const f = `img/${c.id}.webp`; fs.copyFileSync(path.join(pub, 'img', decodeURI(art.cards[c.id].face)), path.join(out, f)); list.push({ id: c.id, name: c.short || c.name, full: c.name, np: c.np, text: c.text, group: c.style, sym: FX[c.id][0], color: FX[c.id][1], move: FX[c.id][2], face: f }); }
for (const s of D.STAGES) if (FX[s.id]) list.push({ id: s.id, name: s.name, full: s.name, text: s.text, group: 'Locations', sym: FX[s.id][0], color: FX[s.id][1], move: FX[s.id][2], stage: 1 });
for (const [id, name] of Object.entries(SHARED)) list.push({ id, name, full: name, text: 'Used by any card', group: 'Shared', sym: FX[id][0], color: FX[id][1], move: FX[id][2] });
for (const [id, name, text] of BOARD) list.push({ id, name, full: name, text, group: 'Board', board: 1 });
const lost = Object.keys(FX).filter(k => !list.some(x => x.id === k)); if (lost.length) console.log('not shown:', lost.join());
console.log('without a drawing:', [...D.CARDS, ...D.STAGES].filter(c => !FX[c.id]).map(c => c.id).join());
fs.writeFileSync(path.join(out, 'effects.json'), '[\n' + list.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
fs.copyFileSync(path.join(pub, 'fx.js'), path.join(out, 'fx.js'));
for (const f of ['cinzel-latin-800-normal', 'barlow-latin-500-normal', 'barlow-latin-700-normal']) fs.copyFileSync(path.join(pub, 'fonts', f + '.woff2'), path.join(out, 'fonts', f + '.woff2'));
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(out, 'index.html'));
console.log(list.length, 'effects');
