// Fate/Grail Order rules engine, adapted from Konoha Clash. Pure state in, state out: no sockets, no timers, seeded randomness.
'use strict';
const { RULES, CARDS, STAGES, EXTRA, byId, stageById, validPlaces } = require('./cards');

function rnd(g) { let t = g.seed = (g.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (g, a) => a[(rnd(g) * a.length) | 0];
function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd(g) * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// o = the side this card is on, st = the effects it's suffering from (Curse, Poison...), mask = its True Name is hidden
const mk = (g, id, o) => ({ uid: ++g.uid, id, o, mod: 0, up: true });
const def = c => byId[c.id];
const LANES = [0, 1, 2];
// Change a card's Power for good, and keep a note of why for the Power breakdown: { i: the card or location behind it, n, t: the trait it looked at, e: the FGO effect }.
// The CPU's test runs (no steps) skip the notes.
function change(g, c, n, i, t, e) {
  c.mod += n; if (!g.steps || !n) return;
  const l = c.log = c.log || [], old = l.find(x => x.i === i && x.t === t && x.e === e); if (old) { old.n += n; old.x = (old.x || 1) + 1; } else l.push({ i, n, t, e });
}
const trait = (c, t) => def(c).traits.includes(t);

// ---------- setup ----------
// Takes locations from a list until there are 3, with no repeats and at most one Master Mission.
function three(out, list) {
  for (const s of list) { if (out.length === 3) break; if (!out.includes(s) && !(s.tier === 'mission' && out.some(x => x.tier === 'mission'))) out.push(s); }
  return out;
}
// Each player brings 3 Rayshift Points (random ones fill any gaps). The match uses 3 of those 6, so one that both players picked is twice as likely.
function pickStages(g, places) {
  const six = [0, 1].flatMap(i => three((validPlaces(places[i]) ? places[i] : []).map(id => stageById[id]), shuffle(g, STAGES.slice())));
  return three([], shuffle(g, six)).map(s => s.id);
}
function newGame(decks, names, seed, stages, places = []) {
  const g = { seed: seed | 0, uid: 0, seq: 0, turn: 0, last: RULES.turns, over: false, winner: null, conceded: null, first: 0, steps: [], who: -1, tally: null, lastReveal: null, p: [], stages: [] };
  g.stages = (stages || pickStages(g, places)).map(id => ({ id, open: false, played: [false, false], lock: [0, 0], side: [[], []] }));
  // pile = discarded cards, fallen = destroyed cards, charge = Mozart's bonus waiting for the next On Reveal card, left = Mana unspent at the end of last turn
  g.p = decks.map((d, i) => ({ name: names[i], deck: shuffle(g, d.map(id => mk(g, id, i))), hand: [], energy: 0, bonus: 0, pile: [], fallen: [], charge: 0, left: 0, trained: 0 }));
  for (const i of [0, 1]) for (let k = 0; k < RULES.openingHand; k++) draw(g, i);
  beginTurn(g);
  g.opening = g.steps; g.steps = null;
  return g;
}

// ---------- queries ----------
const stageIs = (g, s, id) => g.stages[s].open && g.stages[s].id === id;
const room = (g, s, i) => RULES.slots - g.stages[s].side[i].length;
const ups = (g, s, i) => g.stages[s].side[i].filter(c => c.up);
const mine = (g, i) => LANES.flatMap(s => ups(g, s, i));
const has = (c, id) => c.up && c.id === id && !c.muted;                 // is this card's NP live?
const sideHas = (g, s, i, id) => g.stages[s].side[i].some(c => has(c, id));
const anyHas = (g, i, id) => LANES.some(s => sideHas(g, s, i, id));
const isOngoing = c => c.up && !c.muted && def(c).kw === 'ongoing';
const isFam = c => !!def(c).token;
const costOf = (g, i, c) => Math.max(0, def(c).cost - (c.cut || 0) - (c.id === 'qin' ? g.p[i].left : 0));
const where = (g, i, uid) => { for (const s of LANES) { const c = g.stages[s].side[i].find(x => x.uid === uid); if (c) return [s, c]; } return null; };
const mover = c => ['ushi', 'achilles', 'kintoki', 'redhare'].some(id => has(c, id));
const canMove = (g, c) => { if (!c.up || c.moved === g.turn) return false; const w = where(g, c.o, c.uid); return !!w && (mover(c) || stageIs(g, w[0], 'imaginary')) && !stageIs(g, w[0], 'id'); };
const canAct = (g, c) => c.up && !c.muted && !c.acted && ['activate', 'hidden'].includes(def(c).kw) && c.turn < g.turn;
// why player i can't play card c at stage s, or null
function barred(g, s, i, c) {
  if (g.stages[s].lock[i] === g.turn) return 'Kama’s Charm stops you playing cards there this turn.';
  if (sideHas(g, s, i, 'xiangyu')) return 'Xiang Yu stands alone. You can’t play more cards there.';
  if (stageIs(g, s, 'atlantis') && g.turn > 4) return 'Atlantis is closed. No more cards can be played there.';
  if (c && stageIs(g, s, 'gotter') && def(c).cost > 3) return 'Only cards that cost 1 to 3 can be played at Götterdämmerung.';
  return null;
}
// Power of every face-up card plus side totals. With a viewer, a Hidden True Name on the other side counts as 0.
// why = an object to fill with what makes up each card's Power right now, by uid: { w: [changes], a: [traits in use, or 'cls' for the class] }
function compute(g, viewer, why) {
  const pow = {}, tot = LANES.map(() => [0, 0]), ongoing = [0, 1].map(i => mine(g, i).filter(isOngoing).length), tiamat = [0, 1].map(i => mine(g, i).filter(x => has(x, 'tiamat')).length), fams = [0, 1].map(i => mine(g, i).filter(isFam).length), rome = [0, 1].map(i => mine(g, i).filter(x => has(x, 'romulus')).length), grudge = [0, 1].map(i => mine(g, 1 - i).filter(x => has(x, 'kagekiyo')).length);
  for (const s of LANES) for (const i of [0, 1]) {
    const cards = ups(g, s, i), curse = stageIs(g, s, 'avalon') ? 0 : ups(g, s, 1 - i).filter(x => has(x, 'morgan')).length;
    for (const c of cards) {
      const d = def(c), on = isOngoing(c), safe = guard(g, i, c, false, s), w = why && (why[c.uid] = { w: (c.log || []).map(x => ({ ...x })), a: (c.log || []).map(x => x.t).filter(Boolean) }); let v = d.power + c.mod;
      const add = (n, id, uses, e, x) => { v += n; if (!w || !n) return; const t = uses && uses.filter(y => y === 'cls' || d.traits.includes(y)), l = { i: id, n }; if (t && t.length) { w.a.push(...t); l.t = t.join(', '); } if (e) l.e = e; if (x > 1) l.x = x; w.w.push(l); };
      if (has(c, 'artoria')) add(2 * (ongoing[i] - 1), 'artoria');
      if (has(c, 'gawain') && s === 1) add(3, 'gawain');
      if (d.traits.includes('King') || d.traits.includes('Roman')) { const k = cards.filter(x => x !== c && has(x, 'nero')).length; add(2 * k, 'nero', ['King', 'Roman'], null, k); }
      const queen = cards.filter(x => x !== c && has(x, 'boudica')).length; if (queen) add(queen, 'boudica', null, null, queen);
      if (has(c, 'lancer')) add(2 * ups(g, s, 1 - i).length, 'lancer');
      if (has(c, 'nitoalter')) add(g.p[i].pile.length + g.p[i].fallen.length, 'nitoalter');
      if (has(c, 'huyan')) add(fams[i], 'huyan');
      if (rome[i] && (d.cost === 1 || d.cost === 2)) add(rome[i], 'romulus', null, null, rome[i]);
      if (grudge[i] && c.mod < 0 && !safe && !stageIs(g, s, 'avalon')) add(-grudge[i], 'kagekiyo', null, 'Curse', grudge[i]);
      if (d.token && tiamat[i]) add(tiamat[i], 'tiamat', null, null, tiamat[i]);
      if (!safe) add(-curse * (d.traits.includes('Round Table') ? 3 : 2), 'morgan', ['Round Table'], 'Curse', curse);
      if (stageIs(g, s, 'septem')) add(1, 'septem');
      if (stageIs(g, s, 'london') && !safe) add(-1, 'london');
      if (stageIs(g, s, 'babylonia') && d.token) add(2, 'babylonia');
      if (stageIs(g, s, 'camelot') && on) add(2, 'camelot');
      if (stageIs(g, s, 'shimosa') && d.cls === 'Saber') add(2, 'shimosa', ['cls']);
      if (stageIs(g, s, 'seraph') && EXTRA.includes(d.cls)) add(2, 'seraph', ['cls']);
      if (stageIs(g, s, 'olympus') && d.cost >= 5) add(3, 'olympus');
      if (stageIs(g, s, 'onigashima') && (d.cost === 1 || d.cost === 2)) add(2, 'onigashima');
      if (stageIs(g, s, 'yamatai') && d.traits.includes('Divine')) add(2, 'yamatai', ['Divine']);
      if (stageIs(g, s, 'ogawa') && d.traits.includes('Evil')) add(2, 'ogawa', ['Evil']);
      if (stageIs(g, s, 'csejte') && d.traits.includes('Female')) add(1, 'csejte', ['Female']);
      if (w) {   // Master Missions that count traits or classes
        if (stageIs(g, s, 'trinity') && d.traits.includes('Lawful')) w.a.push('Lawful');
        if (stageIs(g, s, 'chaldea')) w.a.push(...d.traits);
        if (stageIs(g, s, 'agartha') && d.cls) w.a.push('cls');
      }
      pow[c.uid] = v; if (!(c.mask && viewer === 1 - i && !g.over)) tot[s][i] += v;
    }
  }
  return { pow, tot };
}
// What a Master Mission counts for each side, or null at an ordinary location
function mission(g, s, C, viewer) {
  const st = g.stages[s]; if (!st.open || stageById[st.id].tier !== 'mission') return null;
  return [0, 1].map(i => {
    const cards = ups(g, s, i), seen = cards.filter(c => !(c.mask && viewer === 1 - i && !g.over));
    if (st.id === 'luluhawa') return cards.length;
    if (st.id === 'agartha') return new Set(cards.map(c => def(c).cls).filter(Boolean)).size;   // a hidden servant still shows its class
    if (st.id === 'chaldea') return new Set(seen.flatMap(c => def(c).traits)).size;
    if (st.id === 'trinity') return seen.filter(c => trait(c, 'Lawful')).length;
    if (st.id === 'tunguska') return seen.length ? Math.max(...seen.map(c => C.pow[c.uid])) : 0;
    return cards.length ? C.tot[s][i] : null;   // Paper Moon
  });
}
// who holds stage s: 0, 1 or -1
function holder(g, s, C, viewer) {
  const m = mission(g, s, C, viewer), t = C.tot[s], up = (a, b) => a === b ? -1 : a > b ? 0 : 1;
  if (!m) return up(t[0], t[1]);
  if (g.stages[s].id === 'papermoon') return m[0] === null && m[1] === null ? -1 : m[0] === null ? 1 : m[1] === null ? 0 : up(m[1], m[0]);
  return m[0] !== m[1] ? up(m[0], m[1]) : up(t[0], t[1]);
}
function standing(g) {   // [stages held by 0, by 1, total 0, total 1]
  const C = compute(g), r = [0, 0, 0, 0];
  for (const s of LANES) { const w = holder(g, s, C); if (w >= 0) r[w]++; r[2] += C.tot[s][0]; r[3] += C.tot[s][1]; }
  return r;
}
const leader = r => r[0] !== r[1] ? (r[0] > r[1] ? 0 : 1) : r[2] !== r[3] ? (r[2] > r[3] ? 0 : 1) : -1;

// ---------- actions ----------
// A hidden servant is written as a marker, so each player's log shows the name that player should see.
const nm = c => c.mask ? `\u0001${c.o}|${c.id}|hidden\u0002` : def(c).name;
const read = (text, viewer) => text.replace(/\u0001(\d)\|(\w+)\|(\w+)\u0002/g, (_, o, real, mask) => byId[+o === viewer ? real : mask].name);
// fx tells the client which animation to play: { id: NP or location, src: uid of the card using it, ko: uid destroyed, card: id discarded, stage: index, eff: FGO effect icon }
// call = the name of the NP being used, said first. act() leaves one in g.call for the first thing that happens.
function step(g, text, hot, kind, fx, call) {
  if (!g.steps) return;
  if (!call && g.call) { call = g.call; g.call = null; }
  if (call) text = `${call}! ${text}`;
  g.steps.push({ text: [read(text, 0), read(text, 1)], hot: (hot || []).map(c => c.uid), kind: kind || '', fx: fx || null, call: call || null, who: g.who, turn: g.turn, view: [snapshot(g, 0), snapshot(g, 1)] });
}
const own = (g, i, c) => `${g.p[i].name}’s ${nm(c)}`;
const sName = (g, s) => g.stages[s].open ? stageById[g.stages[s].id].name : ['the left location', 'the middle location', 'the right location'][s];
function draw(g, i) { const P = g.p[i]; if (!P.deck.length || P.hand.length >= RULES.handLimit) return false; P.hand.push(P.deck.pop()); return true; }
function add(g, s, i, c) { if (room(g, s, i) <= 0 || (isFam(c) && stageIs(g, s, 'archetype'))) return false; c.up = true; c.o = i; g.stages[s].side[i].push(c); return true; }
const otherRoom = (g, s, i) => LANES.filter(t => t !== s && room(g, t, i) > 0);
const weakest = (g, cards) => { const { pow } = compute(g); return cards.slice().reverse().sort((a, b) => pow[a.uid] - pow[b.uid])[0]; };   // ties: the most recent card
const strongest = (g, cards) => { const { pow } = compute(g); return cards.slice().reverse().sort((a, b) => pow[b.uid] - pow[a.uid])[0]; };
const N = id => byId[id].np;
// Familiars from an NP. list = [[location, id], ...]
function call(g, i, list, c, text) { const made = []; for (const [t, id] of list) { const x = mk(g, id); if (add(g, t, i, x)) made.push(x); } if (made.length) step(g, text(made), made, 'up', { id: c.id, src: c.uid }); return made; }
// Who protects card c from being destroyed, weakened or sealed? Siegfried's own armour doesn't stop a Seal. Pass s, the card's location, when it's being weakened: Mash only stops that.
const guard = (g, i, c, seal, s) => has(c, 'siegfried') && !seal ? 'siegfried' : isOngoing(c) && anyHas(g, i, 'jeanne') ? 'jeanne' : s !== undefined && g.stages[s].side[i].some(x => x !== c && has(x, 'mash')) ? 'mash' : null;
const guardSay = (g, i, cards, by) => step(g, by === 'siegfried' ? `The Armor of Fafnir protects ${own(g, i, cards[0])}.` : `${byId[by].name} protects ${cards.map(nm).join(', ')}.`, cards, 'block', { id: by, eff: 'invincible' }, by === 'siegfried' ? null : N(by));
// Georgios takes any enemy NP that picks a single card on his side
function aim(g, s, i, x) {
  if (!x) return x; const p = ups(g, s, i).find(c => has(c, 'georgios')); if (!p || p === x) return x;
  step(g, `${own(g, i, p)} steps in front of ${nm(x)}.`, [p], 'block', { id: 'georgios', src: p.uid }); return p;
}
// Move an in-play card. Returns false if it can't go there.
function shift(g, s, i, c, t, text, fx, name) {
  const side = g.stages[s].side[i], k = side.indexOf(c); if (k < 0 || s === t || room(g, t, i) <= 0 || stageIs(g, s, 'id')) return false;
  side.splice(k, 1); g.stages[t].side[i].push(c);
  if (has(c, 'achilles')) change(g, c, 1, 'achilles');
  const fast = stageIs(g, t, 'shinjuku'); if (fast) change(g, c, 2, 'shinjuku');
  step(g, text, [c], 'move', fx, name);
  if (fast) step(g, `Shinjuku: ${own(g, i, c)} gets +2 Power for moving here.`, [c], 'up', { id: 'shinjuku', stage: t });
  for (const x of mine(g, i)) if (has(x, 'atalanta')) { const e = aim(g, t, 1 - i, strongest(g, ups(g, t, 1 - i))); if (e) { g.call = N('atalanta'); weaken(g, t, 1 - i, [e], 1, { id: 'atalanta', src: x.uid }, null, () => `Arrows rain on ${own(g, 1 - i, e)}: -1 Power.`); g.call = null; } }
  if (has(c, 'kintoki')) { const e = aim(g, t, 1 - i, strongest(g, ups(g, t, 1 - i))); if (e) weaken(g, t, 1 - i, [e], 2, { id: 'kintoki', src: c.uid }, null, () => `${nm(c)} rides straight into ${own(g, 1 - i, e)}: -2 Power.`); }
  if (has(c, 'redhare')) { const o = ups(g, t, i).filter(x => x !== c); boost(g, o, 1, c, 'redhare', `${nm(c)} charges in. ${g.p[i].name}’s other cards here get +1 Power.`); }
  if (has(c, 'melusine')) { c.id = 'albion'; step(g, 'Mélusine remembers what she is and becomes Albion!', [c], 'up', { id: 'transform', src: c.uid }, N('melusine')); }
  return true;
}
// Destroy card c at stage s on side i. by = the player doing it, or -1 for a location. Returns true if it was destroyed.
function destroy(g, s, i, c, by, fx) {
  const side = g.stages[s].side[i], k = side.indexOf(c); if (k < 0) return false;
  if (stageIs(g, s, 'sin')) { step(g, `Nothing dies in SIN. ${own(g, i, c)} is safe.`, [c], 'block', { id: 'sin', stage: s }); return false; }
  const p = by === 1 - i && ups(g, s, i).find(x => has(x, 'leonidas')); if (p) { step(g, `${own(g, i, p)} holds the line. ${nm(c)} isn’t destroyed.`, [c], 'block', { id: 'leonidas', src: p.uid }, N('leonidas')); return false; }
  const safe = guard(g, i, c); if (safe) { guardSay(g, i, [c], safe); return false; }
  const lives = { spartacus: [1, 4], heracles: [3, 2] }[c.id];
  if (lives && has(c, c.id) && (c.guts || 0) < lives[0]) {
    c.guts = (c.guts || 0) + 1; change(g, c, lives[1], c.id, undefined, 'Guts'); const n = lives[0] - c.guts;
    step(g, `Guts! ${own(g, i, c)} stays standing with +${lives[1]} Power.${c.id === 'heracles' ? (n ? ` He has ${n} more ${n > 1 ? 'lives' : 'life'}.` : ' That was his last life.') : ''}`, [c], 'up', { id: c.id, src: c.uid, eff: 'guts' }, N(c.id)); return false;
  }
  const avesta = has(c, 'angra'), back = has(c, 'yu') && otherRoom(g, s, i);
  c.mask = null; side.splice(k, 1); step(g, `${own(g, i, c)} is destroyed.`, [], 'ko', { ...fx, ko: c.uid });
  if (avesta) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x) { g.call = N('angra'); weaken(g, s, 1 - i, [x], 3, { id: 'angra' }, 'Curse'); g.call = null; } }
  for (const x of mine(g, i)) if (has(x, 'barghest')) { change(g, x, 2, 'barghest'); step(g, `${nm(x)} feeds on the fallen: +2 Power.`, [x], 'up', { id: 'barghest', src: x.uid }, N('barghest')); }
  if (back && back.length) { const t = pick(g, back); change(g, c, 1, 'yu'); add(g, t, i, c); step(g, `${nm(c)} cannot die. She returns at ${sName(g, t)} with +1 Power.`, [c], 'up', { id: 'yu', src: c.uid }, N('yu')); return true; }
  if (!isFam(c)) g.p[i].fallen.push(def(c).form || c.id);
  return true;
}
function discard(g, i, c, fx) {
  const P = g.p[i], k = P.hand.indexOf(c); if (k < 0) return;
  P.hand.splice(k, 1); step(g, `${P.name} discards ${nm(c)}.`, [], 'ko', { ...fx, card: c.id });
  const open = LANES.filter(t => room(g, t, i) > 0);
  if (c.id === 'emiya' && open.length) { const s = pick(g, open); c.turn = g.turn; c.seq = ++g.seq; change(g, c, 1, 'emiya'); add(g, s, i, c); step(g, `EMIYA answers the call and joins ${sName(g, s)} with +1 Power.`, [c], 'up', { id: 'emiya', src: c.uid }, N('emiya')); }
  else if (c.id === 'kiritsugu') { change(g, c, 2, 'kiritsugu'); P.hand.push(c); step(g, `${nm(c)} turns back time and returns to ${P.name}’s hand with +2 Power.`, [], 'up', { id: 'kiritsugu', o: i }, N('kiritsugu')); }
  else P.pile.push(c);
  for (const x of mine(g, i)) if (has(x, 'jalter')) { change(g, x, 2, 'jalter'); step(g, `${nm(x)} burns hotter with every loss: +2 Power.`, [x], 'up', { id: 'jalter', src: x.uid }, N('jalter')); }
}
// Lower the Power of some cards on side i, unless they're protected. eff names the effect (Curse, Poison, Burn, Bleed, Drain) and leaves its icon on the card. n can depend on the card. Returns how many were lowered.
const PAST = { Curse: 'Cursed', Poison: 'Poisoned', Burn: 'Burned', Bleed: 'Bleeding', Drain: 'Drained' };
function weaken(g, s, i, cards, n, fx, eff, text) {
  if (!cards.length) return 0; const by = typeof n === 'function' ? n : () => n; fx = { ...fx, eff: eff ? eff.toLowerCase() : 'attack down' };
  if (stageIs(g, s, 'avalon')) { step(g, 'Avalon le Fae shelters the cards here. Nothing is weakened.', cards, 'block', { id: 'avalon', stage: s }); return 0; }
  const safe = cards.filter(c => guard(g, i, c, false, s)), hit = cards.filter(c => !safe.includes(c));
  for (const who of ['siegfried', 'jeanne', 'mash']) { const l = safe.filter(c => guard(g, i, c, false, s) === who); if (l.length) guardSay(g, i, l, who); }
  if (!hit.length) return 0;
  const from = LANES.flatMap(t => g.stages[t].side.flat()).find(c => c.uid === fx.src), uses = { jack: 'Female', mordred: 'Arthur' }[fx.id];   // Shakespeare can be the one using someone else's NP
  const lost = hit.map(by); hit.forEach((c, k) => { change(g, c, -lost[k], from ? from.id : fx.id, uses && trait(c, uses) ? uses : undefined, eff || undefined); if (eff && !(c.st = c.st || []).includes(eff)) c.st.push(eff); });
  step(g, text ? text(hit, lost) : `${hit.map(c => own(g, i, c)).join(', ')} ${hit.length > 1 ? 'are' : 'is'} ${eff ? PAST[eff] : 'weakened'}: -${lost[0]} Power${hit.length > 1 ? ' each' : ''}.`, hit, 'down', fx);
  return hit.length;
}
const heal = c => { c.mod = 0; delete c.log; c.st = (c.st || []).filter(e => e === 'NP Seal'); };
function boost(g, cards, n, src, id, text) { if (!cards.length) return; cards.forEach(c => change(g, c, n, id === 'mozart' ? id : src.id)); step(g, text, cards, 'up', { id, src: src.uid }); }
function seal(g, s, i, x, c) {   // switch off card x's NP
  const by = guard(g, i, x, true); if (by) return guardSay(g, i, [x], by);
  const was = x.mask; x.mask = null; x.muted = true; (x.st = x.st || []).push('NP Seal');
  step(g, `${own(g, i, x)}’s NP is Sealed${was ? ', and its True Name is out' : ''}.`, [x], 'down', { id: c.id, src: c.uid, eff: 'np seal' });
}
const sealable = c => !c.muted && def(c).kw && def(c).kw !== 'cost';
function sacrifice(g, s, i, c) { const x = weakest(g, ups(g, s, i).filter(y => y !== c)); return !!x && destroy(g, s, i, x, i, { id: c.id, src: c.uid }); }
// the last card player i played that's still at stage s
const lastPlayed = (g, s, i) => ups(g, s, i).filter(x => x.seq).sort((a, b) => b.seq - a.seq)[0];
// places BB can bring in: they all do something straight away
const REALMS = ['septem', 'london', 'babylonia', 'camelot', 'solomon', 'shimosa', 'seraph', 'russia', 'sin', 'olympus', 'avalon', 'id', 'ogawa', 'honnouji', 'kumano', 'csejte', 'traum', 'yamatai', 'onigashima', 'imaginary'];

// On Reveal NPs. c = the card using it (Shakespeare can use someone else's).
const REVEAL = {
  sugitani(g, s, i, c) { const h = g.p[i].hand, n = Math.min(2, h.length); if (!n) return; for (const x of shuffle(g, h.slice()).slice(0, n)) discard(g, i, x, { id: 'sugitani', src: c.uid }); const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x) weaken(g, s, 1 - i, [x], 2 * n, { id: 'sugitani', src: c.uid }); },
  chiron(g, s, i, c) { const P = g.p[i]; if (!P.hand.length) return; P.hand.forEach(x => change(g, x, 1, c.id)); step(g, `${nm(c)} trains the cards in ${P.name}’s hand: +1 Power each.`, [], 'up', { id: 'chiron', src: c.uid, o: i }); },
  davinci(g, s, i, c) { const P = g.p[i], n = [0, 1].filter(() => draw(g, i)).length; if (n) step(g, `${P.name} draws ${n > 1 ? '2 cards' : 'a card'}.`, [], 'up', { id: 'davinci', src: c.uid, o: i }); },
  ortlinde(g, s, i, c) { call(g, i, LANES.map(t => [t, 'valkyrie']), c, m => m.length > 1 ? 'Valkyries descend across the field.' : 'A Valkyrie descends.'); },
  diarmuid(g, s, i, c) { const e = ups(g, s, 1 - i), l = [...new Set([strongest(g, e), weakest(g, e)].filter(Boolean).map(x => aim(g, s, 1 - i, x)))]; if (l.length) weaken(g, s, 1 - i, l, 2, { id: 'diarmuid', src: c.uid }, 'Bleed'); },
  caren(g, s, i, c) { const P = g.p[1 - i]; if (!P.hand.length) return; const x = pick(g, P.hand); x.cut = (x.cut || 0) - 1; step(g, `${nm(c)} asks for a donation. A card in ${P.name}’s hand costs 1 more.`, [], 'down', { id: 'caren', src: c.uid, o: 1 - i }); },
  gensai(g, s, i, c) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i).filter(y => y.mod < 0))); if (x) destroy(g, s, 1 - i, x, i, { id: 'gensai', src: c.uid }); },
  kukulkan(g, s, i, c) { const P = g.p[i]; P.sun = (P.sun || 0) + 1; step(g, `The sun rises for ${P.name}: +1 Mana every turn.`, [c], 'up', { id: 'kukulkan', src: c.uid }); },
  noah(g, s, i, c) { for (const t of LANES) { if (t === s || room(g, s, i) <= 0 || stageIs(g, t, 'id')) continue; const x = weakest(g, ups(g, t, i)); if (!x) continue; change(g, x, 2, c.id); shift(g, t, i, x, s, `${nm(x)} boards the Ark with +2 Power.`, { id: 'noah', src: c.uid }); } },
  lancelot(g, s, i, c) { const x = weakest(g, ups(g, s, i).filter(y => y !== c)); if (!x) return; const n = Math.max(0, compute(g).pow[x.uid]), name = nm(x); if (destroy(g, s, i, x, i, { id: 'lancelot', src: c.uid }) && n) boost(g, [c], n, c, 'gain', `${nm(c)} takes ${name}’s Power: +${n}.`); },
  nitocris(g, s, i, c) { const P = g.p[i]; if (!P.fallen.length || room(g, s, i) <= 0) return; const x = mk(g, P.fallen.pop()); x.turn = g.turn; x.seq = ++g.seq; add(g, s, i, x); step(g, `${nm(c)} opens the door to the underworld and brings back ${nm(x)}.`, [x], 'up', { id: 'nitocris', src: c.uid }); },
  ibaraki(g, s, i, c) { const who = g.who; for (const k of [i, 1 - i]) { const h = g.p[k].hand; g.who = k; if (h.length) discard(g, k, pick(g, h), { id: 'ibaraki', src: c.uid }); } g.who = who; },
  nursery(g, s, i, c) { const P = g.p[i], h = P.hand; if (!h.length || h.length >= RULES.handLimit) return; const top = Math.max(...h.map(x => def(x).cost)); h.push(mk(g, pick(g, h.filter(x => def(x).cost === top)).id, i)); step(g, `${nm(c)} writes a second copy of a card in ${P.name}’s hand.`, [], 'up', { id: 'nursery', src: c.uid, o: i }); },
  merlin(g, s, i, c) { const o = mine(g, i).filter(x => x !== c && !isFam(x)); if (!o.length) return; o.forEach(x => change(g, x, trait(x, 'King') ? 2 : 1, c.id, trait(x, 'King') ? 'King' : undefined)); step(g, `Flowers bloom across the field. ${g.p[i].name}’s servants in play get stronger.`, o, 'up', { id: 'merlin', src: c.uid }); },
  takasugi(g, s, i, c) { const x = strongest(g, mine(g, i).filter(isFam)); if (x) call(g, i, LANES.filter(t => t !== s).map(t => [t, x.id]), c, m => `${nm(c)} raises more troops: ${m.length > 1 ? 'two copies' : 'a copy'} of ${nm(x)}.`); },
  locusta(g, s, i, c) { const x = aim(g, s, 1 - i, lastPlayed(g, s, 1 - i)); if (x) weaken(g, s, 1 - i, [x], 2, { id: 'locusta', src: c.uid }, 'Poison'); },
  baobhan(g, s, i, c) { for (const t of LANES) { if (t === s) continue; const x = aim(g, t, 1 - i, strongest(g, ups(g, t, 1 - i))); if (x) weaken(g, t, 1 - i, [x], 2, { id: 'baobhan', src: c.uid }, 'Curse'); } },
  li(g, s, i, c) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x && compute(g).pow[x.uid] >= 9) destroy(g, s, 1 - i, x, i, { id: 'li', src: c.uid }); },
  circe(g, s, i, c) {
    const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i).filter(y => def(y).cost !== null && def(y).cost <= 4))); if (!x) return; const was = own(g, 1 - i, x);
    x.mask = null; x.id = 'piglet'; heal(x); x.st = []; x.muted = false; step(g, `${nm(c)} turns ${was} into a Piglet!`, [x], 'down', { id: 'circe', src: c.uid, eff: 'pigify' });
  },
  muramasa(g, s, i, c) { const h = g.p[i].hand; if (!h.length) return; const top = Math.max(...h.map(x => costOf(g, i, x))), x = pick(g, h.filter(y => costOf(g, i, y) === top)); x.cut = (x.cut || 0) + 2; step(g, `${nm(c)} forges a blade. A card in ${g.p[i].name}’s hand costs 2 less.`, [], 'up', { id: 'muramasa', src: c.uid, o: i }); },
  xuanzang(g, s, i, c) { const k = 1 - i, x = aim(g, s, k, strongest(g, ups(g, s, k))), o = otherRoom(g, s, k); if (!x || !o.length) return; const t = pick(g, o); shift(g, s, k, x, t, `${nm(c)}’s palm sends ${own(g, k, x)} flying to ${sName(g, t)}.`, { id: 'xuanzang', src: c.uid }); },
  mephisto(g, s, i, c) { if (sacrifice(g, s, i, c)) weaken(g, s, 1 - i, ups(g, s, 1 - i), 1, { id: 'mephisto', src: c.uid }, 'Burn', () => 'Bombs go off. Enemy cards here are Burned: -1 Power.'); },
  lubu(g, s, i, c) { if (!sacrifice(g, s, i, c)) return; const x = aim(g, s, 1 - i, weakest(g, ups(g, s, 1 - i))); if (x) destroy(g, s, 1 - i, x, i, { id: 'lubu', src: c.uid }); },
  billy(g, s, i, c) { const P = g.p[i]; if (P.hand.length) discard(g, i, pick(g, P.hand), { id: 'billy', src: c.uid }); if (draw(g, i)) step(g, `${P.name} draws a card.`, [], 'up', { id: 'billy', src: c.uid, o: i }); },
  teach(g, s, i, c) { const h = g.p[i].hand; if (!h.length) return; const low = Math.min(...h.map(x => def(x).cost)); discard(g, i, pick(g, h.filter(x => def(x).cost === low)), { id: 'teach', src: c.uid }); },
  karna(g, s, i, c) { const all = g.p[i].hand.slice(); for (const x of all) discard(g, i, x, { id: 'karna', src: c.uid }); if (all.length) boost(g, [c], 2 * all.length, c, 'karna', `${nm(c)} trades it all for the spear: +${2 * all.length} Power.`); },
  gil(g, s, i, c) {
    const P = g.p[i]; if (!P.pile.length || room(g, s, i) <= 0) return; const v = x => def(x).power + x.mod, x = P.pile.slice().sort((a, b) => v(b) - v(a))[0];
    P.pile.splice(P.pile.indexOf(x), 1); x.turn = g.turn; x.seq = ++g.seq; add(g, s, i, x); step(g, `${nm(c)} opens the vault and brings out ${nm(x)}.`, [x], 'up', { id: 'gil', src: c.uid });
  },
  mozart(g, s, i, c) { g.p[i].charge += 2; step(g, `${g.p[i].name}’s next On Reveal card gets +2 Power.`, [c], 'up', { id: 'mozart', src: c.uid }); },
  andersen(g, s, i, c) { const x = weakest(g, ups(g, s, i).filter(y => y !== c)); if (x) boost(g, [x], 3, c, 'andersen', `${nm(c)} writes a better ending for ${nm(x)}: +3 Power.`); },
  medea(g, s, i, c) { const e = ups(g, s, 1 - i).filter(sealable); if (!e.length) return; const top = Math.max(...e.map(x => def(x).cost || 0)); const x = aim(g, s, 1 - i, pick(g, e.filter(y => (def(y).cost || 0) === top))); if (sealable(x)) seal(g, s, 1 - i, x, c); },
  shakespeare(g, s, i, c) { const id = g.lastReveal; if (!id) return; step(g, `${nm(c)} stages ${byId[id].name}’s NP.`, [c], 'up', { id: 'shakespeare', src: c.uid }); g.call = N(id); REVEAL[id](g, s, i, c); },
  waver(g, s, i, c) { const o = ups(g, s, i).filter(x => x !== c); if (!o.length) return; o.forEach(x => { change(g, x, trait(x, 'Man') ? 2 : 1, c.id, trait(x, 'Man') ? 'Man' : undefined); }); step(g, `${nm(c)} commands the field. The cards here get stronger.`, o, 'up', { id: 'waver', src: c.uid }); },
  tamamo(g, s, i, c) {   // never sets off another Tamamo, so nothing can loop
    for (const x of ups(g, s, i).slice()) { if (x === c || x.muted || def(x).kw !== 'reveal' || x.id === 'tamamo' || !g.stages[s].side[i].includes(x)) continue; step(g, `${nm(c)} sets off ${nm(x)}’s NP again.`, [x], 'up', { id: 'tamamo', src: c.uid }); act(g, s, i, x); }
  },
  hundred(g, s, i, c) { call(g, i, LANES.filter(t => t !== s).map(t => [t, 'persona']), c, m => `${m.length > 1 ? 'Personas slip' : 'A Persona slips'} into the other location${m.length > 1 ? 's' : ''}.`); },
  kotarou(g, s, i, c) { call(g, i, [[s, 'ninja'], [s, 'ninja']], c, m => `${m.length > 1 ? 'Two Fuuma Ninja appear' : 'A Fuuma Ninja appears'}.`); },
  avicebron(g, s, i, c) { const o = otherRoom(g, s, i).filter(t => !stageIs(g, t, 'archetype')); if (!o.length) return; const t = pick(g, o); call(g, i, [[t, 'golem']], c, () => `A Golem rises at ${sName(g, t)}.`); },
  semiramis(g, s, i, c) { call(g, i, LANES.filter(t => t !== s).map(t => [t, 'dtw']), c, m => `${m.length > 1 ? 'Dragon Tooth Warriors march' : 'A Dragon Tooth Warrior marches'} from the Hanging Gardens.`); },
  iskandar(g, s, i, c) { call(g, i, Array(Math.max(0, room(g, s, i))).fill([s, 'soldier']), c, m => `${nm(c)}’s army answers: ${m.length} Soldier${m.length > 1 ? 's join' : ' joins'} him.`); boost(g, mine(g, i).filter(isFam), 1, c, 'iskandar', `${g.p[i].name}’s Familiars in play get +1 Power.`); },
  robin(g, s, i, c) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x) weaken(g, s, 1 - i, [x], y => y.mod < 0 ? 3 : 2, { id: 'robin', src: c.uid }, 'Poison'); },
  jack(g, s, i, c) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x) weaken(g, s, 1 - i, [x], y => trait(y, 'Female') ? 4 : 2, { id: 'jack', src: c.uid }, 'Curse'); },
  medusa(g, s, i, c) { const n = weaken(g, s, 1 - i, ups(g, s, 1 - i), 1, { id: 'medusa', src: c.uid }, 'Drain', () => 'Enemy cards here are Drained: -1 Power each.'); if (n) boost(g, [c], n, c, 'gain', `${nm(c)} gains ${n} Power.`); },
  anastasia(g, s, i, c) { const x = aim(g, s, 1 - i, lastPlayed(g, s, 1 - i)); if (x && sealable(x) && def(x).cost <= 3) seal(g, s, 1 - i, x, c); },
  kama(g, s, i, c) { if (g.turn >= g.last) return; g.stages[s].lock[1 - i] = g.turn + 1; step(g, `${g.p[1 - i].name} is Charmed and can’t play cards here next turn.`, [c], 'up', { id: 'kama', src: c.uid, stage: s, eff: 'charm' }); },
  lip(g, s, i, c) { const x = aim(g, s, 1 - i, weakest(g, ups(g, s, 1 - i))); if (x && compute(g).pow[x.uid] <= 3) destroy(g, s, 1 - i, x, i, { id: 'lip', src: c.uid }); },
  bb(g, s, i, c) { const st = g.stages[s], was = sName(g, s); st.id = pick(g, REALMS.filter(id => !g.stages.some(x => x.id === id))); st.open = true; st.played = [true, true]; step(g, `${nm(c)} rewrites the world. ${was} becomes ${stageById[st.id].name}. ${stageById[st.id].text}`, [c], 'up', { id: 'open', stage: s }); },
  marie(g, s, i, c) { g.p[i].bonus++; step(g, `${g.p[i].name} gets +1 Mana next turn.`, [c], 'up', { id: 'marie', src: c.uid }); },
  irisviel(g, s, i, c) {
    const low = mine(g, i).filter(x => x.mod < 0); if (low.length) { low.forEach(heal); step(g, `${nm(c)} heals ${g.p[i].name}’s weakened cards.`, low, 'up', { id: 'irisviel', src: c.uid }); }
    g.p[i].bonus++; step(g, `${g.p[i].name} gets +1 Mana next turn.`, [c], 'up', { id: 'marie', src: c.uid });
  },
  edison(g, s, i, c) { g.p[i].bonus += 2; step(g, `${g.p[i].name} gets +2 Mana next turn.`, [c], 'up', { id: 'edison', src: c.uid }); },
  mordred(g, s, i, c) { const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); if (x) weaken(g, s, 1 - i, [x], y => trait(y, 'Arthur') ? 6 : 3, { id: 'mordred', src: c.uid }, null, (h, n) => `${nm(c)}’s hatred strikes ${own(g, 1 - i, x)}: -${n[0]} Power.`); },
  astolfo(g, s, i, c) {
    const o = LANES.filter(t => t !== s).flatMap(t => ups(g, t, i).filter(x => x.seq).map(x => [t, x])).sort((a, b) => b[1].seq - a[1].seq)[0]; if (!o || room(g, s, i) <= 0 || stageIs(g, o[0], 'id')) return;
    change(g, o[1], 1, c.id); shift(g, o[0], i, o[1], s, `${nm(c)} flies ${nm(o[1])} here with +1 Power.`, { id: 'astolfo', src: c.uid });
  },
  drake(g, s, i, c) { if (stageIs(g, s, 'id')) return; for (const x of ups(g, s, i)) { if (x === c) continue; const o = otherRoom(g, s, i); if (!o.length) break; const t = pick(g, o); change(g, x, 2, c.id); shift(g, s, i, x, t, `${nm(x)} sails to ${sName(g, t)} with +2 Power.`, { id: 'drake', src: c.uid }); } },
};
// run an On Reveal NP, and say so when it had nothing to do
function act(g, s, i, c) { const n = g.steps && g.steps.length; g.call = N(c.id); REVEAL[c.id](g, s, i, c); g.call = null; if (g.steps && g.steps.length === n) step(g, `${nm(c)}’s ${N(c.id)} has nothing to work on.`, [c], 'fizz', { id: 'fizz', src: c.uid }); }
// Ongoing NPs are always on; this shows which cards one reaches as it arrives.
function announce(g, s, i, c) {
  if (!g.steps) return;
  const here = ups(g, s, i).filter(x => x !== c), all = mine(g, i).filter(x => x !== c), foes = ups(g, s, 1 - i), P = g.p[i].name, Q = g.p[1 - i].name;
  const [text, to] = {
    leonidas: [`${nm(c)} guards ${P}’s cards here. ${Q} can’t destroy them.`, [c, ...here]], nero: [`${nm(c)}’s theater gives ${P}’s other King and Roman cards here +2 Power.`, here.filter(x => trait(x, 'King') || trait(x, 'Roman'))],
    gawain: [s === 1 ? `The sun is at its peak. ${nm(c)} has +3 Power here.` : `${nm(c)} is only at full strength at the middle location.`], ozy: [`${nm(c)} raises his temple. ${Q}’s On Reveal NPs won’t happen here.`], jeanne: [`${nm(c)} protects ${P}’s Ongoing cards.`, [c, ...all.filter(isOngoing)]],
    artoria: [`${nm(c)} draws power from ${P}’s other Ongoing cards.`, all.filter(isOngoing)], jalter: [`${nm(c)} waits for ${P} to discard.`], morgan: [`${nm(c)} Curses enemy cards here.`, foes], georgios: [`${nm(c)} draws enemy NPs away from ${P}’s other cards here.`],
    vlad: [`${nm(c)} plants his stakes. Cards ${Q} plays here will Bleed.`], siegfried: [`${nm(c)} can’t be destroyed or weakened.`], mash: [`${nm(c)} raises her shield. ${P}’s other cards here can’t be weakened.`, [c, ...here]], boudica: [`${nm(c)} gives ${P}’s other cards here +1 Power.`, here], tiamat: [`${nm(c)} gives ${P}’s Familiars +1 Power.`, all.filter(isFam)],
    barghest: [`${nm(c)} waits for the weak to fall.`], nitoalter: [`${nm(c)} gathers the dead. She has +1 Power for each servant ${P} has lost.`], huyan: [`${nm(c)} chains her riders together.`, all.filter(isFam)], lancer: [`${nm(c)} raises the lance that shines to the ends of the world.`, foes],
    romulus: [`${nm(c)} gives ${P}’s other cards that cost 1 or 2 +1 Power.`, all.filter(x => def(x).cost === 1 || def(x).cost === 2)], kagekiyo: [`${nm(c)} Curses every weakened enemy card.`, LANES.flatMap(t => ups(g, t, 1 - i)).filter(x => x.mod < 0)], xiangyu: [`${nm(c)} stands alone. ${P} can’t play more cards here.`],
    atalanta: [`${nm(c)} takes aim. Her arrows follow ${P}’s cards when they move.`],
  }[c.id];
  step(g, text, to && to.length ? to : [c], 'on', { id: c.id, src: c.uid }, N(c.id));
}
function flip(g, s, i, c) {
  const st = g.stages[s], d = def(c), P = g.p[i];
  g.who = i; c.up = true; c.turn = g.turn; c.seq = ++g.seq; if (d.kw === 'hidden') c.mask = true;
  step(g, `${P.name} plays ${nm(c)}${st.open ? ` at ${stageById[st.id].name}` : ''}.`, [c], 'flip', { id: 'play', src: c.uid });
  const v = ups(g, s, 1 - i).find(x => has(x, 'vlad')); if (v) { g.call = N('vlad'); weaken(g, s, i, [c], 2, { id: 'vlad', src: v.uid }, 'Bleed'); g.call = null; }
  if (d.kw === 'ongoing') announce(g, s, i, c);
  else if (d.kw === 'reveal') {
    if (P.charge) { const n = P.charge; P.charge = 0; boost(g, [c], n, c, 'mozart', `Mozart’s requiem gives ${nm(c)} +${n} Power.`); }
    const oz = ups(g, s, 1 - i).find(x => has(x, 'ozy'));
    if (stageIs(g, s, 'salem')) step(g, `Salem’s barrier holds. ${d.name}’s NP doesn’t happen.`, [c], 'block', { id: 'salem', stage: s });
    else if (oz) step(g, `${nm(oz)}’s temple smothers it. ${nm(c)}’s NP doesn’t happen.`, [c], 'block', { id: 'ozy', src: oz.uid }, N('ozy'));
    else {
      const twice = stageIs(g, s, 'solomon');
      for (let n = 0; n < (twice ? 2 : 1) && st.side[i].includes(c); n++) { if (n) step(g, `Solomon: ${d.name}’s NP happens again.`, [c], 'up', { id: 'solomon', stage: s }); act(g, s, i, c); }
      if (c.id !== 'shakespeare') g.lastReveal = c.id;
    }
  }
  if (!st.open) return;
  if (st.id === 'america' && P.trained !== g.turn) { P.trained = g.turn; P.bonus++; step(g, `E Pluribus Unum: ${P.name} gets +1 Mana next turn.`, [], 'up', { id: 'america', stage: s, o: i }); }
  if (st.id === 'vegas' && st.side[i].includes(c)) { if (rnd(g) < .5) { change(g, c, 3, 'vegas'); step(g, `Jackpot! ${nm(c)} gets +3 Power.`, [c], 'up', { id: 'vegas', stage: s }); } else weaken(g, s, i, [c], 1, { id: 'vegas', stage: s }, null, () => `No luck in Las Vegas. ${nm(c)} gets -1 Power.`); }
  if (!st.played[i]) {   // locations that react to the first card played after they open
    st.played[i] = true; const here = st.side[i].includes(c);
    if (st.id === 'yuga' && P.hand.length) { discard(g, i, pick(g, P.hand), { id: 'yuga', stage: s }); if (here) { change(g, c, 3, 'yuga'); step(g, `Yuga Kshetra: ${nm(c)} gets +3 Power.`, [c], 'up', { id: 'yuga', stage: s }); } }
    if (st.id === 'okeanos' && draw(g, i)) step(g, `Okeanos: ${P.name} draws a card.`, [], 'up', { id: 'okeanos', stage: s, o: i });
    if (st.id === 'fuyuki' && here) { step(g, 'The flames of Fuyuki claim their first servant.', [c], 'down', { id: 'fuyuki', stage: s, eff: 'burn' }); destroy(g, s, i, c, -1, { id: 'crush' }); }
  }
}
// use an Activate NP
function activate(g, i, pl) {
  const w = where(g, i, pl.uid); g.who = i; if (!w || !canAct(g, w[1])) return; const [s, c] = w; c.acted = true;
  if (c.id === 'cursedarm') {
    c.mask = null; step(g, `True Name released! ${g.p[i].name}’s hidden servant is Hassan of the Cursed Arm.`, [c], 'up', { id: 'release', src: c.uid });
    const x = aim(g, s, 1 - i, strongest(g, ups(g, s, 1 - i))); g.call = N(c.id); if (x) weaken(g, s, 1 - i, [x], 3, { id: 'cursedarm', src: c.uid }, 'Curse');
  }
  if (c.id === 'fran') { const e = ups(g, s, 1 - i); g.call = N(c.id); if (!e.length) step(g, 'Lightning tears through an empty field.', [c], 'up', { id: 'fran', src: c.uid }); else weaken(g, s, 1 - i, e, 2, { id: 'fran', src: c.uid }, 'Burn', () => 'Enemy cards here are Burned: -2 Power.'); g.call = null; destroy(g, s, i, c, i, { id: 'crush' }); }
  g.call = null;
}

// ---------- turn flow ----------
function beginTurn(g) {
  g.turn++; g.who = -1;
  const k = g.turn - 1, st = g.stages[k]; if (st) st.open = true;
  for (const i of [0, 1]) { const P = g.p[i]; P.energy = Math.max(0, g.turn + P.bonus + (P.sun || 0)); P.bonus = 0; draw(g, i); }
  if (st) {
    step(g, `${stageById[st.id].name} opens. ${stageById[st.id].text}`, [], 'stage', { id: 'open', stage: k });
    if (st.id === 'orleans') { const made = [0, 1].map(i => { const x = mk(g, 'wyvern'); return add(g, k, i, x) && x; }).filter(Boolean); if (made.length) step(g, 'Wyverns circle over Orleans.', made, 'up', { id: 'orleans', stage: k }); }
  }
  const l = leader(standing(g)); g.first = l >= 0 ? l : (rnd(g) < 0.5 ? 0 : 1);
}
// plays, in order: { uid, s } plays a card, { uid, s, mv: 1 } moves one, { uid, act: 1 } activates one. Returns an error string or null.
function check(g, i, plays) {
  if (!Array.isArray(plays) || plays.length > 20) return 'That turn could not be read.';
  let e = g.p[i].energy; const used = LANES.map(s => g.stages[s].side[i].length), seen = new Set(), bad = 'That move isn’t allowed.';
  for (const pl of plays) { if (!pl || typeof pl !== 'object') return bad; const k = pl.uid + (pl.act ? 'a' : ''); if (seen.has(k)) return bad; seen.add(k); }
  for (const pl of plays) if (pl.mv) {   // moves happen before anything is played
    const w = where(g, i, pl.uid); if (!w || !canMove(g, w[1]) || !LANES.includes(pl.s) || pl.s === w[0]) return bad;
    if (used[pl.s] >= RULES.slots) return 'Your side of that location is full.';
    used[w[0]]--; used[pl.s]++;
  }
  for (const pl of plays) if (!pl.mv) {
    if (pl.act) { const w = where(g, i, pl.uid); if (!w || !canAct(g, w[1])) return bad; continue; }
    const c = g.p[i].hand.find(x => x.uid === pl.uid); if (!c || !LANES.includes(pl.s)) return 'That card isn’t in your hand.';
    const no = barred(g, pl.s, i, c); if (no) return no;
    e -= costOf(g, i, c); if (e < 0) return 'Not enough Mana.';
    if (++used[pl.s] > RULES.slots) return 'Your side of that location is full.';
  }
  return null;
}
function reveal(g, plays) {
  const order = [g.first, 1 - g.first], queue = [[], []];
  for (const i of order) { g.who = i; for (const pl of plays[i]) if (pl.mv) { const w = where(g, i, pl.uid); if (!w || !canMove(g, w[1])) continue; w[1].moved = g.turn; shift(g, w[0], i, w[1], pl.s, `${own(g, i, w[1])} moves to ${sName(g, pl.s)}.`, { id: 'move', src: w[1].uid }, mover(w[1]) ? N(w[1].id) : null); } }
  for (const i of [0, 1]) for (const pl of plays[i]) {
    if (pl.mv) continue; if (pl.act) { queue[i].push(pl); continue; }
    const P = g.p[i], c = P.hand.splice(P.hand.findIndex(x => x.uid === pl.uid), 1)[0];
    P.energy -= costOf(g, i, c); c.up = false; g.stages[pl.s].side[i].push(c); queue[i].push({ s: pl.s, c });
  }
  for (const i of order) {
    if (!plays[i].length) { g.who = i; step(g, `${g.p[i].name} plays nothing.`, [], 'pass'); }
    for (const q of queue[i]) if (q.act) activate(g, i, q); else flip(g, q.s, i, q.c);
  }
  // end of turn: card NPs, then locations, left to right
  for (const s of LANES) for (const i of order) for (const c of ups(g, s, i)) {
    g.who = i;
    if (has(c, 'gilles')) { const x = mk(g, 'horror'); if (add(g, s, i, x)) step(g, `${nm(c)} calls up a Sea Horror.`, [x], 'up', { id: 'gilles', src: c.uid }, N('gilles')); }
    if (has(c, 'shuten') && ups(g, s, 1 - i).length) { g.call = N('shuten'); weaken(g, s, 1 - i, ups(g, s, 1 - i), 1, { id: 'shuten', src: c.uid }, 'Poison', () => 'Enemy cards here are Poisoned: -1 Power.'); g.call = null; }
  }
  for (const s of LANES) for (const i of order) for (const c of ups(g, s, i)) if (has(c, 'protea')) { g.who = i; boost(g, [c], 2, c, 'protea', `${nm(c)} keeps growing: +2 Power.`); }
  for (const P of g.p) P.left = P.energy;
  g.who = -1;
  for (const s of LANES) {
    if (stageIs(g, s, 'russia')) { const l = order.map(i => strongest(g, ups(g, s, i))).filter(Boolean); l.forEach(c => change(g, c, 1, 'russia')); if (l.length) step(g, `Only the strong survive in the Russian Lostbelt: ${l.map(c => own(g, c.o, c)).join(' and ')} ${l.length > 1 ? 'get' : 'gets'} +1 Power.`, l, 'up', { id: 'russia', stage: s }); }
    if (stageIs(g, s, 'traum')) { const t = compute(g).tot[s], i = t[0] < t[1] ? 0 : t[1] < t[0] ? 1 : -1; if (i >= 0) { const x = mk(g, 'traumsoldier'); if (add(g, s, i, x)) step(g, `Reinforcements reach ${g.p[i].name} in Traum: a Traum Soldier joins the battle.`, [x], 'up', { id: 'traum', stage: s }); } }
    if (stageIs(g, s, 'honnouji')) for (const i of order) { const x = weakest(g, ups(g, s, i)); if (x) weaken(g, s, i, [x], 1, { id: 'honnouji', stage: s }, 'Burn'); }
    if (stageIs(g, s, 'kumano')) { const l = order.flatMap(i => ups(g, s, i)).filter(c => c.mod < 0); if (l.length) { l.forEach(heal); step(g, `Kumano Hot Springs: ${l.map(c => own(g, c.o, c)).join(', ')} ${l.length > 1 ? 'are' : 'is'} back to full strength.`, l, 'up', { id: 'kumano', stage: s }); } }
    if (stageIs(g, s, 'mictlan') && g.turn === 4) for (const i of order) { const P = g.p[i]; if (!P.fallen.length || room(g, s, i) <= 0) continue; const id = P.fallen.splice((rnd(g) * P.fallen.length) | 0, 1)[0], x = mk(g, id); x.turn = g.turn; x.seq = ++g.seq; add(g, s, i, x); step(g, `The underworld gives back ${own(g, i, x)}.`, [x], 'up', { id: 'mictlan', stage: s }); }
  }
  if (g.turn >= g.last) { g.over = true; g.winner = leader(standing(g)); unmask(g); }
  if (g.steps) g.tally = { turn: g.turn, rows: [0, 1].map(v => { const C = compute(g, v); return LANES.map(s => ({ n: g.stages[s].open ? stageById[g.stages[s].id].name : 'Hidden Location', t: [C.tot[s][v], C.tot[s][1 - v]], w: turnTo(holder(g, s, C, v), v) })); }) };
}
const unmask = g => g.stages.forEach(st => st.side.flat().forEach(c => { c.mask = null; }));
const turnTo = (w, viewer) => w < 0 ? 0 : w === viewer ? 1 : -1;
function playTurn(g, plays) { g.steps = []; reveal(g, plays); if (!g.over) beginTurn(g); const out = g.steps; g.steps = null; return out; }
function concede(g, i) { g.over = true; g.winner = 1 - i; g.conceded = i; unmask(g); }

// What player i may see. Enemy face-down cards show only their class card, and a Hidden True Name shows no name or Power.
function snapshot(g, i) {
  const why = {}, C = compute(g, i, why), P = g.p[i], F = g.p[1 - i], back = c => `${def(c).metal} ${def(c).cls}`.toLowerCase();
  const about = c => { const x = why[c.uid]; return { w: x.w.length ? x.w : undefined, a: x.a.length ? [...new Set(x.a)] : undefined }; };   // the Power breakdown and the traits in use
  const me = c => !c.up ? { u: c.uid, i: c.id, up: 0, b: back(c) } : { u: c.uid, i: c.id, p: C.pow[c.uid], up: 1, m: c.muted ? 1 : 0, k: c.mask ? 1 : undefined, f: c.st, mv: canMove(g, c) ? 1 : 0, ac: canAct(g, c) ? 1 : 0, ...about(c) };
  const foe = c => !c.up ? { u: c.uid, up: 0, b: back(c) } : c.mask ? { u: c.uid, i: 'hidden', p: 0, up: 1, m: 0, f: c.st } : { u: c.uid, i: c.id, p: C.pow[c.uid], up: 1, m: c.muted ? 1 : 0, f: c.st, ...about(c) };
  return { turn: g.turn, pic: g.pic, last: g.last, energy: P.energy, first: g.first === i, charge: P.charge, deck: P.deck.length,
    hand: P.hand.map(c => ({ u: c.uid, i: c.id, cost: costOf(g, i, c), p: def(c).power + c.mod, w: c.log && c.log.length ? c.log : undefined })),
    foe: { hand: F.hand.length, deck: F.deck.length },
    rest: g.over ? P.deck.map(c => ({ i: c.id, p: def(c).power + c.mod })).reverse() : undefined,   // the undrawn deck, next card first, shown once the match is over
    stages: g.stages.map((st, s) => { const m = mission(g, s, C, i);
      return { id: st.open ? st.id : null, me: st.side[i].map(me), foe: st.side[1 - i].map(foe), t: [C.tot[s][i], C.tot[s][1 - i]], w: turnTo(holder(g, s, C, i), i), q: m && [m[i], m[1 - i]], no: barred(g, s, i, null), max: stageIs(g, s, 'gotter') ? 3 : 0 }; }) };
}
module.exports = { newGame, playTurn, reveal, check, compute, mission, holder, standing, leader, concede, snapshot, costOf, room, shuffle, canMove, canAct, CARDS };
