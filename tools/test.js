// Rules checks plus thousands of random matches looking for broken states.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), E = require('../src/engine'), D = require('../src/cards');
const PLAIN = ['atlantis', 'atlantis', 'atlantis'], eq = assert.deepEqual;   // Atlantis is quiet until turn 5
// Rule checks use fixed Power values, so tuning a card in cards.js doesn't break them.
const real = {}, FIX = {yu: 2, barghest: 4, sugitani: 3, nitoalter: 4, romulus: 4, lancer: 5, chiron: 3, davinci: 2, ortlinde: 2, huyan: 2, diarmuid: 3, kagekiyo: 4, caren: 2, gensai: 3, kukulkan: 2, xiangyu: 11, redhare: 2, noah: 5, lancelot: 3, nitocris: 4, ibaraki: 4, kiritsugu: 6, mash: 4, boudica: 2, nursery: 2, merlin: 4, tiamat: 4, takasugi: 4, locusta: 1, baobhan: 4, li: 3, circe: 4, muramasa: 3, protea: 2, kintoki: 4, xuanzang: 4, mephisto: 3, angra: 1, fran: 3, spartacus: 3, lubu: 4, heracles: 5, billy: 1, teach: 3, emiya: 3, jalter: 4, karna: 5, gil: 7, leonidas: 1, nero: 3, gawain: 4, ozy: 4, jeanne: 7, artoria: 6, mozart: 1, andersen: 3, medea: 3, shakespeare: 4, waver: 3, tamamo: 7, hundred: 1, gilles: 1, kotarou: 3, avicebron: 4, semiramis: 4, iskandar: 6, robin: 2, cursedarm: 3, jack: 3, medusa: 4, shuten: 5, morgan: 6, anastasia: 2, georgios: 4, kama: 2, vlad: 4, lip: 5, bb: 9, marie: 2, irisviel: 3, edison: 3, siegfried: 9, mordred: 9, qin: 9, ushi: 1, astolfo: 2, atalanta: 3, achilles: 5, drake: 6, melusine: 5, albion: 9, golem: 5};
for (const [id, p] of Object.entries(FIX)) { real[id] = D.byId[id].power; D.byId[id].power = p; }
let n = 0; const t = (name, f) => { try { f(); } catch (e) { console.error('FAILED:', name); throw e; } n++; };
function b(stages = PLAIN, turn = 4) { const g = E.newGame([D.DECKS[0].cards, D.DECKS[1].cards], ['A', 'B'], 7, stages); g.p.forEach(P => { P.hand = []; P.energy = 0; }); g.turn = turn; g.stages.forEach(s => { s.open = true; s.side = [[], []]; }); g.first = 0; g.steps = []; return g; }
const card = (g, id, o = 0) => ({ uid: ++g.uid, id, o, mod: 0, up: true, turn: 1, seq: ++g.seq });
const put = (g, s, i, ...ids) => ids.map(id => { const c = card(g, id, i); g.stages[s].side[i].push(c); return c; });
const hand = (g, i, ...ids) => ids.map(id => { const c = card(g, id, i); g.p[i].hand.push(c); return c; });
function play(g, i, ...list) { const pl = [[], []]; for (const [id, s] of list) pl[i].push({ uid: hand(g, i, id)[0].uid, s }); g.p[i].energy = 99; E.reveal(g, pl); return g; }
const does = (g, i, ...pl) => { const err = E.check(g, i, pl); if (err) return err; const a = [[], []]; a[i] = pl; E.reveal(g, a); return null; };
const P = (g, id, i = 0) => { const { pow } = E.compute(g); for (const s of g.stages) for (const c of s.side[i]) if (c.id === id) return pow[c.uid]; return null; };
const ids = (g, s, i = 0) => g.stages[s].side[i].map(c => c.id), count = (g, id, i = 0) => g.stages.reduce((a, s) => a + s.side[i].filter(c => c.id === id).length, 0);

t('pool', () => { eq(D.CARDS.length, 90); assert(D.DECKS.every(d => D.validDeck(d.cards) && D.validPlaces(d.places) && d.places.length === 3)); eq(new Set(D.DECKS.flatMap(d => d.cards)).size, 90); for (const s of new Set(D.CARDS.map(c => c.style))) eq(D.CARDS.filter(c => c.style === s).length, 10); });
t('cards and locations never share an id', () => { for (const s of D.STAGES) assert(!D.byId[s.id], s.id); });
t('every card has its own NP, FGO number and full traits', () => { eq(new Set(D.CARDS.map(c => c.np)).size, 90); eq(new Set(D.CARDS.map(c => c.no)).size, 90); for (const c of D.CARDS) { eq(c.traits.filter(x => ['Man', 'Earth', 'Sky', 'Star'].includes(x)).length, 1, c.id); assert(D.CLASSES[c.cls], c.id); assert(D.FACES[c.id], c.id); } });
t('art: portraits for every servant, and summon variants', () => { const a = D.art().cards; for (const c of D.CARDS) assert(a[c.id].face && a[c.id].full, c.id); for (const c of [...D.FORMS, ...D.TOKENS]) if (a[c.id].summons) eq(a[c.id].summons.length, ['persona', 'dtw', 'soldier'].includes(c.id) ? 3 : c.id === 'traumsoldier' ? 7 : c.id === 'valkyrie' ? 2 : 1, c.id); });
t('every trait an NP or location names exists on a card', () => { const all = new Set(D.CARDS.flatMap(c => c.traits)); for (const x of ['King', 'Roman', 'Man', 'Round Table', 'Female', 'Arthur', 'Evil', 'Lawful', 'Divine']) assert(all.has(x), x); });
t('mephisto, angra', () => { const g = b(); put(g, 0, 0, 'angra'); put(g, 0, 1, 'siegfried', 'bb', 'marie'); play(g, 0, ['mephisto', 0]); eq(ids(g, 0), ['mephisto']); eq(P(g, 'bb', 1), 5); eq(P(g, 'marie', 1), 1); eq(P(g, 'siegfried', 1), 9); });
t('mephisto needs a sacrifice', () => { const g = b(); put(g, 0, 1, 'bb'); play(g, 0, ['mephisto', 0]); eq(P(g, 'bb', 1), 9); });
t('lu bu trades', () => { const g = b(); put(g, 0, 0, 'angra'); put(g, 0, 1, 'marie'); play(g, 0, ['lubu', 0]); eq(ids(g, 0, 1), []); });
t('guts', () => { const g = b(); put(g, 0, 0, 'spartacus'); play(g, 0, ['mephisto', 0]); eq(P(g, 'spartacus'), 7); play(g, 0, ['mephisto', 0]); eq(count(g, 'spartacus') + count(g, 'mephisto'), 2); const h = b(); put(h, 0, 0, 'heracles'); for (let k = 0; k < 3; k++) { play(h, 0, ['lubu', 0]); h.stages[0].side[0] = h.stages[0].side[0].filter(c => c.id === 'heracles'); } eq(P(h, 'heracles'), 11); play(h, 0, ['lubu', 0]); eq(count(h, 'heracles'), 0); });
t('fran', () => { const g = b(); const [f] = put(g, 0, 0, 'fran'); put(g, 0, 1, 'bb'); eq(does(g, 0, { uid: f.uid, act: 1 }), null); eq(P(g, 'bb', 1), 7); eq(count(g, 'fran'), 0); });
t('discard', () => { const g = b(); put(g, 1, 0, 'jalter'); hand(g, 0, 'emiya', 'bb'); play(g, 0, ['teach', 0]); eq(P(g, 'emiya'), 4); eq(P(g, 'jalter'), 6); play(g, 0, ['karna', 2]); eq(P(g, 'karna'), 7); eq(P(g, 'jalter'), 8); play(g, 0, ['gil', 0]); eq(P(g, 'bb'), 9); });
t('billy swaps a card', () => { const g = b(); hand(g, 0, 'bb'); const d = g.p[0].deck.length; play(g, 0, ['billy', 0]); eq(g.p[0].pile.map(c => c.id), ['bb']); eq(g.p[0].deck.length, d - 1); eq(g.p[0].hand.length, 1); });
t('nero, gawain, artoria', () => { const g = b(); put(g, 0, 0, 'nero', 'leonidas', 'spartacus', 'robin'); eq([P(g, 'nero'), P(g, 'leonidas'), P(g, 'spartacus'), P(g, 'robin')], [3, 3, 5, 2]); put(g, 1, 0, 'gawain'); eq(P(g, 'gawain'), 7); put(g, 2, 0, 'artoria'); eq(P(g, 'artoria'), 12); });
t('leonidas stops enemy destruction only', () => { const g = b(); put(g, 0, 1, 'leonidas', 'marie'); play(g, 0, ['lip', 0]); eq(ids(g, 0, 1).length, 2); const h = b(); put(h, 0, 0, 'leonidas'); play(h, 0, ['mephisto', 0]); eq(count(h, 'leonidas'), 0); });
t('jeanne guards Ongoing cards; siegfried guards himself', () => { const g = b(); put(g, 0, 1, 'jeanne', 'artoria', 'marie'); play(g, 0, ['medusa', 0], ['medea', 0]); eq(P(g, 'artoria', 1), 8); eq(P(g, 'marie', 1), 1); assert(!g.stages[0].side[1].some(c => c.muted && c.id !== 'marie')); const h = b(); put(h, 0, 1, 'siegfried'); play(h, 0, ['robin', 0]); eq(P(h, 'siegfried', 1), 9); play(h, 0, ['medea', 0], ['robin', 0]); eq(P(h, 'siegfried', 1), 7); });
t('ozymandias and salem stop On Reveal', () => { const g = b(); put(g, 0, 1, 'ozy'); play(g, 0, ['marie', 0]); eq(g.p[0].bonus, 0); const h = b(['salem', 'atlantis', 'atlantis']); play(h, 0, ['marie', 0]); eq(h.p[0].bonus, 0); });
t('mozart, andersen, zhuge liang', () => { const g = b(); play(g, 0, ['mozart', 0], ['andersen', 0], ['waver', 0]); eq(P(g, 'mozart'), 5); eq(P(g, 'andersen'), 7); eq(P(g, 'waver'), 3); });
t('zhuge liang gives +1 without the Man trait', () => { const g = b(); put(g, 0, 0, 'fran', 'marie'); play(g, 0, ['waver', 0]); eq(P(g, 'fran'), 4); eq(P(g, 'marie'), 4); });
t('shakespeare repeats, tamamo replays', () => { const g = b(); play(g, 0, ['edison', 0], ['shakespeare', 1]); eq(g.p[0].bonus, 4); play(g, 0, ['marie', 2], ['tamamo', 2]); eq(g.p[0].bonus, 6); const h = b(); put(h, 0, 0, 'shakespeare'); h.lastReveal = 'tamamo'; play(h, 0, ['tamamo', 0]); });
t('familiars', () => { const g = b(); play(g, 0, ['hundred', 0]); eq([count(g, 'persona'), ids(g, 0).length], [2, 1]); play(g, 0, ['kotarou', 0]); eq(count(g, 'ninja'), 2); play(g, 0, ['iskandar', 1]); eq(count(g, 'soldier'), 2); eq(P(g, 'soldier'), 3); eq(P(g, 'persona'), 2); const h = b(['archetype', 'atlantis', 'atlantis']); play(h, 0, ['kotarou', 0]); eq(count(h, 'ninja'), 0); });
t('gilles', () => { const g = b(); play(g, 0, ['gilles', 0]); eq(count(g, 'horror'), 1); });
t('robin, jack, morgan', () => { const g = b(); put(g, 0, 1, 'bb'); play(g, 0, ['robin', 0], ['robin', 0]); eq(P(g, 'bb', 1), 4); eq(g.stages[0].side[1][0].st, ['Poison']); play(g, 0, ['jack', 0]); eq(P(g, 'bb', 1), 0); const h = b(); put(h, 0, 0, 'morgan'); put(h, 0, 1, 'gawain', 'bb'); eq([P(h, 'gawain', 1), P(h, 'bb', 1)], [1, 7]); });
t('shuten poisons, irisviel cures', () => { const g = b(); put(g, 0, 1, 'bb'); play(g, 0, ['shuten', 0]); eq(P(g, 'bb', 1), 8); g.stages[0].side[0] = []; play(g, 1, ['irisviel', 1]); eq(P(g, 'bb', 1), 9); eq(g.p[1].bonus, 1); });
t('hidden true name', () => { const g = b(); put(g, 0, 1, 'bb'); play(g, 0, ['cursedarm', 0]); const c = g.stages[0].side[0][0]; assert(c.mask); const v = E.snapshot(g, 1).stages[0]; eq(v.foe[0].i, 'hidden'); eq(v.t[1], 0); eq(E.snapshot(g, 0).stages[0].t[0], 3); const said = g.steps.map(s => s.text); assert(!said.some(x => /Cursed Arm/.test(x[1]))); assert(said.some(x => /Cursed Arm/.test(x[0]))); assert(!JSON.stringify(g.steps.map(s => s.view[1])).includes('cursedarm')); g.turn++; eq(does(g, 0, { uid: c.uid, act: 1 }), null); eq(P(g, 'bb', 1), 6); eq(E.snapshot(g, 1).stages[0].foe[0].i, 'cursedarm'); });
t('georgios takes the hit', () => { const g = b(); put(g, 0, 1, 'georgios', 'bb'); play(g, 0, ['robin', 0]); eq([P(g, 'georgios', 1), P(g, 'bb', 1)], [2, 9]); });
t('kama, vlad, anastasia, lip', () => { const g = b(PLAIN, 3); play(g, 0, ['kama', 0]); g.turn++; hand(g, 1, 'marie'); g.p[1].energy = 9; assert(/Charm/.test(E.check(g, 1, [{ uid: g.p[1].hand[0].uid, s: 0 }]))); const h = b(); put(h, 0, 0, 'vlad'); play(h, 1, ['bb', 0]); eq(P(h, 'bb', 1), 7); const k = b(); put(k, 0, 1, 'leonidas'); play(k, 0, ['anastasia', 0], ['lip', 0]); eq(count(k, 'leonidas', 1), 0); });
t('bb changes the location', () => { const g = b(); play(g, 0, ['bb', 0]); assert(g.stages[0].id !== 'atlantis'); });
t('mordred hates arthur', () => { const g = b(); put(g, 0, 1, 'artoria'); play(g, 0, ['mordred', 0]); eq(P(g, 'artoria', 1), 0); });
t('qin costs less', () => { const g = b(); const [q] = hand(g, 0, 'qin'); g.p[0].left = 2; eq(E.costOf(g, 0, q), 4); });
t('moves', () => { const g = b(); const [a, m] = put(g, 0, 0, 'achilles', 'melusine'); put(g, 2, 0, 'atalanta'); put(g, 1, 1, 'bb'); eq(does(g, 0, { uid: a.uid, s: 1, mv: 1 }), null); eq(P(g, 'achilles'), 6); eq(P(g, 'bb', 1), 8); assert(E.check(g, 0, [{ uid: a.uid, s: 0, mv: 1 }])); play(g, 0, ['drake', 0]); eq(m.id, 'albion'); eq(P(g, 'albion'), 11); const h = b(['id', 'atlantis', 'atlantis']); const [u] = put(h, 0, 0, 'ushi'); assert(!E.canMove(h, u)); });
t('astolfo', () => { const g = b(); put(g, 1, 0, 'melusine'); play(g, 0, ['astolfo', 0]); eq(ids(g, 0), ['astolfo', 'albion']); eq(P(g, 'albion'), 10); });
t('locations', () => {
  const at = (id, c, i = 0) => { const g = b([id, 'atlantis', 'atlantis']); put(g, 0, i, c); return P(g, c, i); };
  eq([at('septem', 'marie'), at('london', 'marie'), at('babylonia', 'golem'), at('camelot', 'nero'), at('shimosa', 'nero'), at('seraph', 'bb'), at('seraph', 'marie'), at('olympus', 'bb'), at('ogawa', 'jack'), at('csejte', 'jack')], [3, 1, 7, 5, 5, 11, 2, 12, 5, 4]);
  let g = b(['fuyuki', 'atlantis', 'atlantis']); play(g, 0, ['bb', 0]); g = b(['fuyuki', 'atlantis', 'atlantis']); play(g, 0, ['marie', 0], ['teach', 0]); eq(ids(g, 0), ['teach']);
  g = b(['solomon', 'atlantis', 'atlantis']); play(g, 0, ['marie', 0]); eq(g.p[0].bonus, 2);
  g = b(['avalon', 'atlantis', 'atlantis']); put(g, 0, 1, 'marie'); play(g, 0, ['robin', 0], ['morgan', 0]); eq(P(g, 'marie', 1), 2);
  g = b(['sin', 'atlantis', 'atlantis']); put(g, 0, 0, 'angra'); play(g, 0, ['mephisto', 0]); eq(count(g, 'angra'), 1);
  g = b(['russia', 'honnouji', 'atlantis']); put(g, 0, 0, 'marie', 'bb'); put(g, 1, 0, 'robin', 'gil'); E.reveal(g, [[], []]); eq([P(g, 'marie'), P(g, 'bb'), P(g, 'robin'), P(g, 'gil')], [2, 10, 1, 7]);
  g = b(['kumano', 'atlantis', 'atlantis']); put(g, 0, 1, 'bb'); play(g, 0, ['robin', 0]); eq([P(g, 'bb', 1), g.stages[0].side[1][0].st], [9, []]);
  g = b(['mictlan', 'atlantis', 'atlantis']); g.p[0].fallen = ['bb']; E.reveal(g, [[], []]); eq(count(g, 'bb'), 1);
  g = b(['gotter', 'atlantis', 'atlantis']); hand(g, 0, 'bb'); g.p[0].energy = 9; assert(E.check(g, 0, [{ uid: g.p[0].hand[0].uid, s: 0 }]));
});
const why = (g, id, i = 0) => { const y = {}; E.compute(g, undefined, y); for (const s of g.stages) for (const c of s.side[i]) if (c.id === id) return { w: y[c.uid].w.map(x => [x.i, x.n, x.t || x.e || '']), a: y[c.uid].a }; };
t('power breakdown and traits in use', () => {
  let g = b(); put(g, 0, 0, 'nero', 'gawain'); put(g, 0, 1, 'morgan'); eq(why(g, 'gawain'), { w: [['nero', 2, 'King'], ['morgan', -3, 'Round Table']].filter(x => x[0] !== 'nero' || D.byId.gawain.traits.includes('King')), a: [...(D.byId.gawain.traits.includes('King') ? ['King'] : []), 'Round Table'] });
  g = b(); put(g, 0, 1, 'artoria'); play(g, 0, ['mordred', 0]); eq(why(g, 'artoria', 1), { w: [['mordred', -6, 'Arthur']], a: ['Arthur'] });
  g = b(); put(g, 0, 1, 'marie'); play(g, 0, ['jack', 0], ['shuten', 0]); E.reveal(g, [[], []]); eq(why(g, 'marie', 1).w, [['jack', -4, 'Female'], ['shuten', -2, 'Poison']]); eq(why(g, 'marie', 1).a, ['Female']); g.stages[0].side[0] = []; play(g, 1, ['irisviel', 1]); eq(why(g, 'marie', 1), { w: [], a: [] });
  g = b(); put(g, 0, 0, 'fran'); play(g, 0, ['mozart', 1], ['andersen', 0]); eq(why(g, 'andersen').w, [['mozart', 2, '']]); eq(why(g, 'fran').w, [['andersen', 3, '']]);
  g = b(['trinity', 'chaldea', 'atlantis']); put(g, 0, 0, 'leonidas'); put(g, 1, 0, 'marie'); eq(why(g, 'leonidas').a, ['Lawful']); eq(why(g, 'marie').a, D.byId.marie.traits);
});
t('second set: destroy and discard', () => {
  let g = b(); put(g, 0, 0, 'bb'); play(g, 0, ['lancelot', 0]); eq(ids(g, 0), ['lancelot']); eq(P(g, 'lancelot'), 12); play(g, 0, ['nitocris', 1]); eq(ids(g, 1), ['nitocris', 'bb']); eq(P(g, 'bb'), 9); eq(g.p[0].fallen, []);
  g = b(); hand(g, 0, 'bb'); hand(g, 1, 'marie'); play(g, 0, ['ibaraki', 0]); eq(g.p.map(x => x.pile.map(c => c.id)), [['bb'], ['marie']]);
  g = b(); hand(g, 0, 'kiritsugu'); put(g, 1, 0, 'jalter'); play(g, 0, ['karna', 0]); eq(g.p[0].hand.map(c => [c.id, c.mod]), [['kiritsugu', 2]]); eq(E.snapshot(g, 0).hand[0].p, 8); eq(P(g, 'jalter'), 6);
});
t('second set: mash, boudica, tiamat, merlin, takasugi', () => {
  let g = b(); put(g, 0, 1, 'mash', 'marie'); play(g, 0, ['medusa', 0], ['morgan', 0]); eq([P(g, 'mash', 1), P(g, 'marie', 1)], [0, 2]);
  g = b(); put(g, 0, 0, 'boudica', 'golem', 'marie'); put(g, 1, 0, 'tiamat', 'soldier'); eq([P(g, 'boudica'), P(g, 'golem'), P(g, 'marie'), P(g, 'tiamat'), P(g, 'soldier')], [2, 7, 3, 4, 3]); play(g, 0, ['merlin', 2]); eq([P(g, 'boudica'), P(g, 'marie'), P(g, 'soldier')], [4, 4, 3]);
  g = b(); put(g, 0, 0, 'golem'); play(g, 0, ['takasugi', 0]); eq(count(g, 'golem'), 3);
});
t('second set: weaken and control', () => {
  let g = b(); put(g, 0, 1, 'marie', 'bb'); play(g, 0, ['locusta', 0]); eq(P(g, 'bb', 1), 7); play(g, 0, ['baobhan', 1]); eq(P(g, 'bb', 1), 5);
  g = b(); put(g, 0, 1, 'bb', 'marie'); play(g, 0, ['li', 0]); eq(ids(g, 0, 1), ['marie']); play(g, 0, ['li', 0]); eq(ids(g, 0, 1), ['marie']);
  g = b(); put(g, 0, 1, 'cursedarm', 'bb')[0].mask = true; play(g, 0, ['circe', 0]); eq(ids(g, 0, 1), ['piglet', 'bb']); eq(P(g, 'piglet', 1), 1); eq(E.snapshot(g, 0).stages[0].foe[0].i, 'piglet');
});
t('second set: ramp and move', () => {
  let g = b(); const [m, q] = hand(g, 0, 'marie', 'bb'); play(g, 0, ['muramasa', 0]); eq([E.costOf(g, 0, q), E.costOf(g, 0, m)], [D.byId.bb.cost - 2, D.byId.marie.cost]); play(g, 0, ['nursery', 1]); eq(g.p[0].hand.map(c => c.id), ['marie', 'bb', 'bb']);
  g = b(); put(g, 0, 0, 'protea'); E.reveal(g, [[], []]); eq(P(g, 'protea'), 4);
  g = b(); const [k] = put(g, 0, 0, 'kintoki'); put(g, 1, 1, 'bb'); eq(does(g, 0, { uid: k.uid, s: 1, mv: 1 }), null); eq(P(g, 'bb', 1), 7);
  g = b(); put(g, 0, 1, 'bb', 'marie'); play(g, 0, ['xuanzang', 0]); eq(ids(g, 0, 1), ['marie']); eq(count(g, 'bb', 1), 1);
});
t('second set: locations', () => {
  const at = (id, c) => { const g = b([id, 'atlantis', 'atlantis']); put(g, 0, 0, c); return P(g, c); };
  eq([at('yamatai', 'karna'), at('yamatai', 'marie'), at('onigashima', 'marie'), at('onigashima', 'bb'), at('onigashima', 'golem')], [7, 2, 4, 9, 5]);
  let g = b(['traum', 'atlantis', 'atlantis']); put(g, 0, 0, 'marie'); E.reveal(g, [[], []]); eq(ids(g, 0, 1), ['traumsoldier']); eq(D.art().cards.traumsoldier.summons.length, 7); eq(D.art().cards.soldier.summons.length, 3);
  g = b(['imaginary', 'atlantis', 'atlantis']); const [x, y] = put(g, 0, 0, 'bb', 'marie'); assert(E.canMove(g, x)); eq(does(g, 0, { uid: x.uid, s: 1, mv: 1 }), null); assert(!E.canMove(g, x)); eq(ids(g, 1), ['bb']);
  g = b(['vegas', 'atlantis', 'atlantis']); play(g, 0, ['marie', 0]); assert([5, 1].includes(P(g, 'marie')));
});
t('third set: destroy and discard', () => {
  let g = b(); put(g, 0, 0, 'yu'); put(g, 1, 0, 'barghest', 'nitoalter'); play(g, 0, ['mephisto', 0]); eq(count(g, 'yu'), 1); eq(ids(g, 0), ['mephisto']); eq([P(g, 'yu'), P(g, 'barghest'), P(g, 'nitoalter')], [3, 6, 4]); eq(g.p[0].fallen, []);
  g = b(); put(g, 1, 0, 'nitoalter'); put(g, 0, 1, 'bb'); hand(g, 0, 'marie', 'ushi', 'drake'); play(g, 0, ['sugitani', 0]); eq(P(g, 'bb', 1), 5); eq(g.p[0].hand.length, 1); eq(P(g, 'nitoalter'), 6);
});
t('third set: romulus, artoria lancer, huyan, ortlinde', () => {
  let g = b(); put(g, 0, 0, 'lancer', 'marie', 'golem'); put(g, 0, 1, 'bb', 'ushi'); put(g, 1, 0, 'romulus'); eq([P(g, 'lancer'), P(g, 'marie'), P(g, 'golem'), P(g, 'romulus')], [9, 3, 5, 4]);
  g = b(); put(g, 0, 0, 'huyan', 'bb', 'drake'); play(g, 0, ['ortlinde', 0]); eq(count(g, 'valkyrie'), 2); eq(P(g, 'huyan'), 4);
});
t('third set: hand and mana', () => {
  let g = b(); const [m] = hand(g, 0, 'marie'); const d = g.p[0].deck.length; play(g, 0, ['chiron', 0], ['davinci', 0]); eq([m.mod, g.p[0].hand.length, g.p[0].deck.length], [1, 3, d - 2]); eq(E.snapshot(g, 0).hand[0].w, [{ i: 'chiron', n: 1, t: undefined, e: undefined }]);
  g = b(); const [q] = hand(g, 1, 'marie'); play(g, 0, ['caren', 0]); eq(E.costOf(g, 1, q), D.byId.marie.cost + 1);
  g = E.newGame([D.DECKS[0].cards, D.DECKS[1].cards], ['A', 'B'], 7, PLAIN); g.p[0].sun = 1; E.playTurn(g, [[], []]); eq(g.p.map(x => x.energy), [3, 2]);
});
t('third set: weaken and control', () => {
  let g = b(); put(g, 0, 1, 'bb', 'drake', 'marie'); put(g, 1, 0, 'kagekiyo'); play(g, 0, ['diarmuid', 0]); eq([P(g, 'bb', 1), P(g, 'drake', 1), P(g, 'marie', 1)], [6, D.byId.drake.power, -1]); play(g, 0, ['gensai', 0]); eq(ids(g, 0, 1), ['drake', 'marie']);
});
t('third set: xiang yu, red hare, noah', () => {
  let g = b(); put(g, 0, 0, 'xiangyu'); const [m] = hand(g, 0, 'marie'); g.p[0].energy = 9; assert(/Xiang Yu/.test(E.check(g, 0, [{ uid: m.uid, s: 0 }]))); eq(E.check(g, 0, [{ uid: m.uid, s: 1 }]), null);
  g = b(); const [h] = put(g, 0, 0, 'redhare'); put(g, 1, 0, 'bb', 'marie'); eq(does(g, 0, { uid: h.uid, s: 1, mv: 1 }), null); eq([P(g, 'bb'), P(g, 'marie'), P(g, 'redhare')], [10, 3, 2]);
  g = b(); put(g, 1, 0, 'bb', 'marie'); put(g, 2, 0, 'ushi'); play(g, 0, ['noah', 0]); eq(ids(g, 0).sort(), ['marie', 'noah', 'ushi']); eq(P(g, 'marie'), 4);
});
t('master missions', () => { const m = (id, a, c) => { const g = b([id, 'atlantis', 'atlantis']); put(g, 0, 0, ...a); put(g, 0, 1, ...c); return E.holder(g, 0, E.compute(g)); };
  eq([m('agartha', ['marie', 'medea'], ['bb']), m('chaldea', ['artoria'], ['bb']), m('tunguska', ['marie', 'marie'], ['bb']), m('luluhawa', ['marie', 'medea'], ['bb']), m('papermoon', ['marie'], ['bb']), m('papermoon', [], ['bb']), m('trinity', ['leonidas'], ['bb'])], [0, 0, 1, 0, 0, 1, 0]); });

for (const id in real) D.byId[id].power = real[id];   // the random matches use the real numbers
// random matches with random decks: nothing may break, repeat or leak
const M = 4000, used = new Set(); let steps = 0;
for (let k = 0; k < M; k++) {
  const r = { seed: k * 7919 + 13 }, deck = () => E.shuffle(r, D.CARDS.map(c => c.id)).slice(0, 12), g = E.newGame([deck(), deck()], ['A', 'B'], k), any = m => { r.seed = Math.imul(r.seed ^ 0x9E3779B9, 1664525) + 1013904223 | 0; return (r.seed >>> 0) % m; };
  while (!g.over) {
    const pl = [0, 1].map(i => { const out = [], tryIt = x => { if (E.check(g, i, [...out, x]) === null) out.push(x); };
      for (const st of g.stages) for (const c of st.side[i]) { if (E.canMove(g, c) && any(2)) tryIt({ uid: c.uid, s: any(3), mv: 1 }); if (E.canAct(g, c) && any(2)) tryIt({ uid: c.uid, act: 1 }); }
      for (const c of g.p[i].hand) tryIt({ uid: c.uid, s: any(3) }); return out; });
    const out = E.playTurn(g, pl); steps += out.length;
    const all = [...g.stages.flatMap(s => s.side.flat()), ...g.p.flatMap(P => [...P.hand, ...P.deck, ...P.pile])]; eq(new Set(all.map(c => c.uid)).size, all.length);
    for (const s of g.stages) for (const i of [0, 1]) { assert(s.side[i].length <= 4); for (const c of s.side[i]) { eq(c.o, i); used.add(c.id); } }
    for (const s of out) for (const v of [0, 1]) { assert(!/undefined|NaN|null|\u0001/.test(s.text[v]), s.text[v]); for (const st of s.view[v].stages) for (const c of st.foe) if (!c.up) assert(!c.i); }
    const y = {}, { pow } = E.compute(g, undefined, y); for (const v of Object.values(pow)) assert(Number.isFinite(v));
    for (const s of g.stages) for (const c of s.side.flat()) if (c.up) {   // every breakdown adds up, and only names real cards, locations and traits
      eq(D.byId[c.id].power + y[c.uid].w.reduce((a, x) => a + x.n, 0), pow[c.uid], c.id); for (const x of y[c.uid].w) assert(D.byId[x.i] || D.stageById[x.i], x.i); for (const x of y[c.uid].a) assert(x === 'cls' || D.byId[c.id].traits.includes(x), x); }
    for (const s of out) for (const v of [0, 1]) for (const st of s.view[v].stages) for (const c of [...st.me, ...st.foe]) if (c.up) { if (c.i === 'hidden') assert(!c.w && !c.a); else eq(D.byId[c.i].power + (c.w || []).reduce((a, x) => a + x.n, 0), c.p, c.i); }
  }
}
eq([...D.CARDS, ...D.FORMS, ...D.TOKENS].filter(c => !used.has(c.id)).map(c => c.id), []);
console.log(`${n} rule checks and ${M} random matches passed (${steps} steps).`);
