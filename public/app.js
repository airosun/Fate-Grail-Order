'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('fgo.' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('fgo.' + k, JSON.stringify(v)); } catch {} } };
let pid = store.get('pid'); if (!pid) { pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 12); store.set('pid', pid); }
let D, card = {}, stage = {}, sock, st = null, page = 'home';
let acct = { on: false, user: null }, myDecks = store.get('decks', []), chosen = store.get('chosen', 'destroy'), foeDeck = '', edit = null, filter = 'All', tab = 'decks';
let staged = [], playing = null, shown = '', fast = false, popCard = null, waiting = false;

const allDecks = () => [...D.decks, ...myDecks];
const deckOf = id => allDecks().find(d => d.id === id) || D.decks[0];
const full = d => d.cards.length === D.rules.deckSize;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); }
function go(p) { page = p; render(); scrollTo(0, 0); }

// ---------- card markup ----------
const NONE = '#4a5880', enc = f => 'img/' + f.split('/').map(encodeURIComponent).join('/');
const colorOf = d => d.color || D.classes[d.cls] || NONE;
const clsIcon = d => d.cls ? `<img class="clsIcon ${d.metal}" src="img/classes/${encodeURIComponent(d.cls.toLowerCase())}.webp" alt="${d.cls}" draggable="false">` : '';
const stars = d => d.stars === null || d.stars === undefined ? '' : d.stars ? `<span class="stars ${d.metal}" role="img" aria-label="${d.stars} star${d.stars > 1 ? 's' : ''}">${ICON.star.repeat(d.stars)}</span>` : '<span class="stars black">No stars</span>';
const rankOf = p => D.ranks.find(r => p >= r.min);
const nameOf = id => card[id].short || card[id].name;
// home screen buttons: three different servants, picked once each time the page loads
let faces = null;
function homeFaces() { if (faces) return faces; const pool = D.cards.filter(c => D.art[c.id].full); faces = []; while (faces.length < 3) faces.push(pool.splice(Math.random() * pool.length | 0, 1)[0].id); return faces; }
function tileArt(id) { const { b, d } = D.frames[id], v = (k, f) => `--${k}p:${f[0]}% ${f[1]}%;--${k}z:${f[2] / 100};`; return `<i class="tileArt" aria-hidden="true"><img src="${enc(D.art[id].full)}" alt="" draggable="false" style="${v('b', b)}${v('d', d)}"></i>`; }
// framing from the studio: cover = the picture always fills its frame, spriteCSS = a cut-out placed by its middle
const cover = ([x, y, z]) => `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z / 100})`, spriteCSS = ([x, y, z], full) => `left:${full ? x + '%' : `calc(50% + ${x - 50}cqmin)`};top:${full ? y + '%' : `calc(50% + ${(y - 50) * 1.13}cqmin)`};width:${z}cqmin;height:${z}cqmin`;   // small cards measure from the middle, so a wide card on a computer shows the same spot as a tall one on a phone
const spriteFrame = src => D.frames['sum-' + src.replace(/^.*\//, '').replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '')];
// Small cards use the servant's face portrait; the full card uses the full art. Until a portrait is uploaded, the small card zooms in on the face in the full art.
function picture(id, full, lazy, u) {
  const a = D.art[id] || {}, d = card[id], l = lazy ? 'loading="lazy"' : '', img = (src, cls, css = '') => `<span class="art ${cls}"><img src="${enc(src)}" alt="" draggable="false" ${l} style="${css}"></span>`;
  if (d.hidden) return `<span class="art"><img class="cc" src="${classCard(d.metal + ' ' + d.cls)}" alt="" draggable="false"></span>`;
  if (a.summons) { const src = a.summons[variant(u, a.summons.length)]; return img(src, 'sprite', spriteCSS(spriteFrame(src)[full ? 'f' : 's'], full)); }   // summons are cut-out figures, shown whole
  if (full) { if (a.full) return img(a.full, 'whole', D.frames[id] ? cover(D.frames[id].f) : ''); if (a.face) return img(a.face, 'whole'); }
  else { if (a.face) return img(a.face, 'portrait', D.frames[id] ? cover(D.frames[id].s) : ''); if (a.full) {   // put the face [x, y] near the middle of the window
    const [fx, fy, z] = D.faces[id] || [50, 22, 230], k = z / 118, w = 1 / k, h = .752 / k, at = (f, n, mid) => Math.max(0, Math.min(100, (f / 100 - mid * n) / (1 - n) * 100)), x = at(fx, w, .5), y = at(fy, h, .5), oy = (fy / 100 - .376) / .248;
    const top = Math.max(0, Math.min(1, oy)) * .248, yy = Math.max(0, Math.min(1, ((fy / 100 - top) / .752 - .5 * w) / (1 - w)));
    return img(a.full, 'zoomed', `object-position:50% ${Math.max(0, Math.min(1, oy)) * 100}%;transform-origin:${x}% ${yy * 100}%;transform:scale(${k})`); } }
  return `<span class="art drawn"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${SYM[d.sym] || SYM.star}</svg></span>`;
}
// which picture a summon uses: random for each copy, but the same for both players and all match long
const variant = (u, n) => { let h = Math.imul((u || 0) + 1 + (st && st.match || 0) * 977, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA6B); return ((h ^ (h >>> 13)) >>> 0) % n; };
const classCard = b => `img/classcards/${encodeURIComponent(b.toLowerCase())}.webp`;
const backOf = c => c.b || `${card[c.i].metal} ${card[c.i].cls}`;
const EFF = { Curse: 'curse', Poison: 'poison', Burn: 'burn', Bleed: 'bleed', Drain: 'drain', 'NP Seal': 'np seal' };
const effIcon = e => `<img src="img/effects/${encodeURIComponent(EFF[e])}.webp" alt="${e}" draggable="false">`;
function cardHTML(id, o = {}) {
  const d = card[id], p = o.p ?? d.power, diff = p - d.power;
  return `<div class="card m-${d.metal} ${d.token ? 'extra' : ''} ${o.cls || ''}" style="--c:${colorOf(d)}">${picture(id, o.full, o.lazy, o.u)}` +
    (o.cost !== undefined && o.cost !== null ? `<span class="cost">${o.cost}</span>` : '') + (o.mask ? `<span class="eye">${ICON.eye}</span>` : '') + (o.can ? `<span class="can">${o.can === 'mv' ? ICON.move : ICON.act}</span>` : '') + (o.tag ? `<span class="tag">${o.tag}</span>` : '') +
    `<span class="pow r-${d.hidden ? 'e' : rankOf(p).id} ${d.hidden ? '' : diff > 0 ? 'hi' : diff < 0 ? 'lo' : ''}">${d.hidden ? '?' : p}</span>${clsIcon(d)}${o.eff && o.eff.length ? `<span class="effs">${o.eff.map(effIcon).join('')}</span>` : ''}${o.full ? `<span class="nm" style="--n:${Math.min(25, Math.floor(375 / d.name.length))}px">${esc(d.name)}` : `<span class="nm${nameOf(id).length < 10 ? '' : nameOf(id).includes(' ') ? ' two' : nameOf(id).length > 10 ? ' slim' : ''}" style="--len:${nameOf(id).length}">${esc(nameOf(id))}`}</span></div>`;
}
const textOf = id => card[id].text || (card[id].form ? 'A transformed servant. No other NP.' : 'A Familiar with no NP.');
function sheet(html) { const e = $('#sheet'); e.classList.remove('pop'); popCard = null; e.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; e.hidden = false; const b = e.querySelector('button'); if (b) b.focus(); }
const closeSheet = () => { $('#sheet').hidden = true; $('#sheet').classList.remove('pop'); popCard = null; };
const head = t => `<div class="sheetTop"><h2>${t}</h2><button class="iconBtn" data-act="close" aria-label="Close">${ICON.close}</button></div>`;
// Why a card's Power is what it is: base Power, then every change. w = the changes the server sent, or null for a card that isn't in play yet.
function whyHTML(id, p, w) {
  const d = card[id], name = x => x.i === id && d.np ? d.np : card[x.i] ? nameOf(x.i) : stage[x.i].name;
  const row = x => { const more = [x.e && x.e !== 'Guts' ? effIcon(x.e) + x.e : x.e, x.t && `${esc(x.t)} trait${x.t.includes(',') ? 's' : ''}`, x.x > 1 && `${x.x} times`].filter(Boolean).join(', '); return `<span class="wr"><span>${esc(name(x))}${more ? `<small>${more}</small>` : ''}</span><b class="${x.n > 0 ? 'up' : 'dn'}">${x.n > 0 ? '+' : '−'}${Math.abs(x.n)}</b></span>`; };
  return `<span class="wh">Power Breakdown</span><span class="wn">${esc(nameOf(id))}</span><span class="wl"><span class="wr"><span>Base Power</span><b>${d.power}</b></span>${(w || []).map(row).join('')}${w && w.length ? '' : `<span class="wx">${w ? 'Nothing is changing it right now.' : 'NPs and locations change it once it’s in play.'}</span>`}</span><span class="wr sum"><span>Power Now</span><b class="pow r-${rankOf(p).id}">${p}</b></span>`;
}
function flipWhy(on) {   // swap between the card and its breakdown
  const e = $('#sheet'), w = e.querySelector('.why'); if (!w) return; w.hidden = !on; e.querySelector('.flipper').inert = on; (on ? w : e.querySelector('.flipper')).focus({ preventScroll: true });
}
// The card lifts to the middle of the screen, spins, and lands on its back, where the ability is written.
function cardPop(id, o = {}, actions = '', from = null) {
  const d = card[id], e = $('#sheet'), p = o.p ?? d.power, kw = { reveal: 'On Reveal', ongoing: 'Ongoing', destroyed: 'When Destroyed', discarded: 'When Discarded', activate: 'Activate', hidden: 'Hidden True Name', guts: 'Guts', end: 'End of Turn', transform: 'Transform', move: 'Move', cost: 'Cost' }[d.kw];
  const notes = [o.mask && `${st && st.spec ? 'The opponent sees' : 'Your opponent sees'} only a hidden ${d.cls}.`, ...(o.eff || []).map(x => ({ Curse: 'Cursed', Poison: 'Poisoned', Burn: 'Burned', Bleed: 'Bleeding', Drain: 'Drained', 'NP Seal': 'NP Sealed' })[x]).map((n, k) => `${effIcon(o.eff[k])}${n}`), p !== d.power && !d.hidden && o.w === undefined && `Printed Power is ${d.power}.`].filter(Boolean);
  const facts = d.hidden ? ['Power unknown'] : [d.token ? 'Familiar' : null, d.cost !== null ? `Cost ${o.cost ?? d.cost}` : null, o.w === undefined ? `Power ${p}` : `<u data-why>Power ${p}</u>`, `Rank ${rankOf(p).name}`].filter(Boolean);
  e.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(d.name)}"><button class="flipper" data-act="turn" aria-label="Flip the card"><span class="face front">${cardHTML(id, { full: 1, u: o.u, p, cost: o.cost ?? d.cost })}</span>
    <span class="face rear" style="--c:${colorOf(d)}"><span class="rearTop"><b>${esc(d.name)}</b>${stars(d)}${facts.map(f => `<i>${f}</i>`).join('')}</span>${d.np ? `<span class="jn">${esc(d.np)}</span>` : ''}${kw ? `<span class="kw">${kw}</span>` : ''}<span class="txt">${esc(textOf(id).replace(/^(On Reveal|Ongoing|When Destroyed|When Discarded|End of Turn|Transform|Activate|Move|Guts|Hidden True Name): /, '').replace(/^./, c => c.toUpperCase()))}</span>${notes.map(n => `<span class="note">${n}</span>`).join('')}<span class="traits">${d.cls ? `<i class="isCls${(o.a || []).includes('cls') ? ' used' : ''}">${clsIcon(d)}${d.cls}</i>` : ''}${d.traits.map(x => (o.a || []).includes(x) ? `<i class="used" title="In use">${esc(x)}</i>` : `<i>${esc(x)}</i>`).join('')}</span></span></button>${o.w === undefined || d.hidden ? '' : `<button class="why" data-act="unwhy" hidden aria-label="Back to the card" style="--c:${colorOf(d)}">${whyHTML(id, p, o.w)}</button><button class="whyKey" data-act="why">Power Breakdown</button>`}
    <div class="btns">${actions}<button class="btn" data-act="close">Close</button></div></div>`;
  e.hidden = false; e.classList.add('pop'); popCard = o.hand || null;
  const back = e.querySelector('.rear'), last = back.querySelector('.traits'); if (last.offsetTop + last.offsetHeight > back.clientHeight - 6) back.classList.add('tight');
  const f = e.querySelector('.flipper'), r = f.getBoundingClientRect(), q = from && from.getBoundingClientRect();
  f.classList.add('back-up');
  if (o.why && e.querySelector('.why')) return flipWhy(true);   // opened from the Power number: straight to the breakdown
  if (!calm.matches) f.animate([{ transform: q ? `perspective(1100px) translate(${q.left + q.width / 2 - r.left - r.width / 2}px, ${q.top + q.height / 2 - r.top - r.height / 2}px) scale(${q.width / r.width}) rotateY(0)` : 'perspective(1100px) scale(.3) rotateY(0)' }, { transform: 'perspective(1100px) scale(1.04) rotateY(0)', offset: .32 }, { transform: 'perspective(1100px) scale(1.04) rotateY(20deg)', offset: .45 }, { transform: 'perspective(1100px) scale(1) rotateY(540deg)' }], { duration: 950, easing: 'ease-in-out' });
  // swap the sides at 90, 270 and 450 degrees of that spin
  if (!calm.matches) { const cut = [90, 270, 450].map(d => .45 + .55 * (d - 20) / 520), swap = v => [{ opacity: v }, ...cut.flatMap((offset, k) => [{ opacity: k % 2 ? 1 - v : v, offset }, { opacity: k % 2 ? v : 1 - v, offset }]), { opacity: 1 - v }]; [['.front', 1], ['.rear', 0]].forEach(([q, v]) => f.querySelector(q).animate(swap(v), { duration: 950, easing: 'ease-in-out' })); }
  e.querySelector('.btns .btn:not([disabled])').focus({ preventScroll: true });
}
function rules() {
  const list = k => D.stages.filter(x => x.tier === k).map(x => `<li><b>${x.name}:</b> ${x.text.replace('Master Mission: ', '').replace(/^./, c => c.toUpperCase())}</li>`).join('');
  const traits = {}; for (const c of D.cards) for (const x of c.traits) (traits[x] = traits[x] || []).push(nameOf(c.id));
  return [['play', 'How to Play', `<ul><li><b>Claim two of the three Holy Grails.</b> Each location holds one. After turn 6, the higher total Power at a location claims it, unless it’s a Master Mission. If Grails are tied, total Power across the board decides.</li><li>You get 1 Mana on turn 1, 2 on turn 2, up to 6. Unspent Mana is lost.</li><li>Both Masters choose at once. Cards flip after you both end the turn, and whoever is winning flips first.</li><li>Each side of a location holds 4 cards.</li><li>Drag a card to a location, or tap it to read it and choose where to play it. You can take it back until you end your turn.</li><li>Cards with a glowing corner can move or activate this turn. Tap one to use it. Moves happen before any cards flip.</li><li>Tap the Power number on a card in play to see what makes it up.</li></ul>
  <h3>Rank</h3><p>A card’s rank follows its current Power.</p><ul class="ranks">${D.ranks.slice().reverse().map((x, i, a) => `<li><span class="pow r-${x.id}">${x.name}</span>${i === a.length - 1 ? `${x.min} or more` : i ? `${x.min} to ${a[i + 1].min - 1}` : '1 or less'}</li>`).join('')}</ul>`],
  ['np', 'NPs and Effects', `<h3>Noble Phantasms</h3><p>Every servant’s ability is their Noble Phantasm, or NP.</p><ul><li><b>On Reveal</b> happens once, when the card flips.</li><li><b>Ongoing</b> is active while the card is in play.</li><li><b>Activate</b> is used once, on any turn after the card is played.</li><li><b>End of Turn</b> repeats every turn.</li><li><b>Guts</b> keeps a servant in play when they would be destroyed.</li><li><b>Transform</b> turns a servant into a stronger form for good.</li><li><b>Hidden True Name</b> shows your opponent only a class card. The servant’s Power still counts, but your opponent can’t see it.</li><li><b>Familiars</b> are summoned by NPs and can’t go in a Party.</li></ul>
  <h3>Effects</h3><ul class="effList">${[['Curse', 'loses Power'], ['Poison', 'loses Power'], ['Burn', 'loses Power'], ['Bleed', 'loses Power'], ['Drain', 'loses Power to an enemy'], ['NP Seal', 'its NP stops working']].map(([e, x]) => `<li>${effIcon(e)}<b>${e}:</b> ${x}</li>`).join('')}</ul>`],
  ['traits', 'Traits', `<h3>Traits</h3><p>Servants keep their FGO traits. Some NPs and locations look for one. When you open a card in play, a gold trait is one that’s being used right now.</p><ul class="traitList">${Object.keys(traits).sort().map(x => `<li><b>${esc(x)}:</b> ${esc(traits[x].join(', '))}</li>`).join('')}</ul>`],
  ['places', 'Locations', `<h3>Singularities and Lostbelts</h3><p>Each Party has 3 Rayshift Points. A match uses 3 of the 6 that you and your opponent bring, so a location you both picked is more likely.</p><ul>${list('place')}</ul><h3>Master Missions</h3><p>These have their own way to win. Ties go to higher total Power, and a match has one at most.</p><ul>${list('mission')}</ul>`]];
}
function help() { const l = rules(); sheet(head('How to Play') + l.map(x => x[2]).join('')); }
let ruleTab = 'play';
const rulesPage = () => { const l = rules(), on = l.find(x => x[0] === ruleTab); return `<div class="rules"><div class="ruleTabs" role="tablist">${l.map(([k, n]) => `<button role="tab" aria-selected="${k === ruleTab}" data-rule="${k}">${n}</button>`).join('')}</div><div class="ruleBox" role="tabpanel">${on[2]}</div></div>`; };

// ---------- menu pages ----------
function home() {
  const [w1, w2, w3] = homeFaces();
  return `<div class="home"><div class="title"><h1><small>Fate</small>Grail Order</h1></div>
  <div class="homeTabs" role="tablist">${[['home', 'Play'], ['rules', 'Rules']].map(([k, n]) => `<button role="tab" aria-selected="${page === k}" data-go="${k}">${n}</button>`).join('')}</div>
  ${page === 'rules' ? rulesPage() : `  <div class="nameRow"><label for="name">Your Name</label><input id="name" maxlength="14" autocomplete="off" placeholder="Player" value="${esc(store.get('name', ''))}"></div>
  ${acctLine('home')}
  <nav class="menu"><button class="tile tCpu" data-go="cpu"><b>Play the CPU</b><span>Test a Party right away</span>${tileArt(w1)}</button>
  <button class="tile tRoom" data-go="room"><b>Play a Friend</b><span>Share a 4-letter room code</span>${tileArt(w2)}</button>
  <button class="tile tDeck" data-go="decks"><b>Servants and Parties</b><span>See all ${D.cards.length} servants, build a Party of 12</span>${tileArt(w3)}</button></nav>`}</div>`;
}
// ---------- accounts ----------
// Signed out: decks live in this browser. Signed in: they live in the account, and any built here beforehand move over.
async function api(path, method = 'GET', body) {
  let r, j = {};
  try { r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body), credentials: 'same-origin' }); j = await r.json(); } catch { throw new Error('No connection to the server. Try again in a moment.'); }
  if (!r.ok) { if (r.status === 401 && acct.user) { acct.user = null; myDecks = tidy(store.get('decks', [])); render(); } throw new Error(j.error || 'That didn’t work. Try again.'); }
  return j;
}
const tidy = l => (Array.isArray(l) ? l : []).filter(d => d && Array.isArray(d.cards)).map(d => ({ id: String(d.id), name: String(d.name || 'My Party'), cards: d.cards.filter(c => card[c]), places: (Array.isArray(d.places) ? d.places : []).filter(p => stage[p]).slice(0, 3) }));
async function signedIn(user, decks) {
  const mine = tidy(store.get('decks', [])), left = []; acct.user = user; myDecks = tidy(decks);
  for (const d of mine) { try { await api('/api/account/decks/' + encodeURIComponent(d.id), 'PUT', d); myDecks = myDecks.filter(x => x.id !== d.id).concat(d); } catch { left.push(d); } }
  store.set('decks', left);
  if (!store.get('name', '')) store.set('name', user.name);
  return { moved: mine.length - left.length, left: left.length };
}
async function putDeck(d) {
  if (acct.user) await api('/api/account/decks/' + encodeURIComponent(d.id), 'PUT', { name: d.name, cards: d.cards, places: d.places });
  const k = myDecks.findIndex(x => x.id === d.id); if (k < 0) myDecks.push(d); else myDecks[k] = d;
  if (!acct.user) store.set('decks', myDecks);
}
async function dropDeck(id) { if (acct.user) await api('/api/account/decks/' + encodeURIComponent(id), 'DELETE'); myDecks = myDecks.filter(x => x.id !== id); if (!acct.user) store.set('decks', myDecks); }
const acctLine = where => !acct.on ? '' : `<div class="acct ${where}Acct">${acct.user ? `<span>Signed in as <b>${esc(acct.user.name)}</b></span><button class="btn" data-act="logout">Sign Out</button>` : `<span>${where === 'home' ? 'Keep your Parties on any device.' : 'Parties you build are only saved in this browser.'}</span><button class="btn" data-act="signin">Sign In</button>`}</div>`;
function acctSheet(isNew) {
  sheet(head(isNew ? 'Create an Account' : 'Sign In') + `<form id="acctForm" data-new="${isNew ? 1 : ''}"><label for="acName">Name</label><input id="acName" name="username" maxlength="14" autocomplete="username" autocapitalize="off" spellcheck="false" required>
  <label for="acPass">Password</label><input id="acPass" name="password" type="password" maxlength="128" ${isNew ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'} required>${isNew ? '<p class="hint">At least 8 characters. There’s no email reset, so save it somewhere safe.</p>' : ''}
  <p class="err" id="acErr" role="alert"></p><button class="btn go">${isNew ? 'Create Account' : 'Sign In'}</button></form><button class="btn swap" data-act="${isNew ? 'signin' : 'signup'}">${isNew ? 'I Already Have an Account' : 'Create an Account'}</button>`);
  $('#acName').focus();
}
async function sendAcct(f) {
  const b = f.querySelector('button'), name = f.username.value, password = f.password.value; b.disabled = true; $('#acErr').textContent = '';
  try {
    const r = await api(f.dataset.new ? '/api/account/signup' : '/api/account/login', 'POST', { name, password }), m = await signedIn(r.user, r.decks);
    closeSheet(); toast(m.left ? `Signed in, but ${m.left} Party${m.left > 1 ? 's' : ''} from this browser couldn’t be moved.` : m.moved ? `Signed in. ${m.moved} Party${m.moved > 1 ? 's' : ''} moved to your account.` : `Signed in as ${r.user.name}.`); render();
  } catch (e) { const er = $('#acErr'); if (er) er.textContent = e.message; b.disabled = false; }
}
const topBar = (t, back = 'home') => `<div class="top"><button class="iconBtn" data-go="${back}" aria-label="Back">${ICON.back}</button><h1>${t}</h1><button class="iconBtn" data-act="help" aria-label="How to play">${ICON.help}</button></div>`;
function deckTile(d, tools) {
  const f = card[d.face || d.cards[0]] || D.cards[0], own = !d.plan;
  return `<div class="deckWrap"><button class="deck ${!tools && chosen === d.id ? 'on' : ''}" data-deck="${esc(d.id)}" ${!tools ? `aria-pressed="${chosen === d.id}"` : ''}><h3>${esc(d.name)}</h3><em>${own ? `${d.cards.length} of 12 cards` : d.style}</em><p>${own ? esc(d.cards.slice(0, 5).map(c => nameOf(c)).join(', ')) + (d.cards.length > 5 ? '…' : '') : d.plan}</p><p class="favs">${ICON.pin}${d.places.length ? d.places.map(p => stage[p].name).join(', ') : 'Random locations'}</p><span class="face" style="background:${colorOf(f)}">${picture(f.id)}</span></button>
  ${tools ? `<div class="deckTools"><button data-copy="${esc(d.id)}">${ICON.cards}Copy</button>${own ? `<button data-edit="${esc(d.id)}">${ICON.edit}Edit</button><button data-del="${esc(d.id)}">${ICON.trash}Delete</button>` : ''}</div>` : ''}</div>`;
}
const deckPicker = () => `<div class="decks">${allDecks().filter(full).map(d => deckTile(d)).join('')}</div>`;
function cpuPage() { return `<div class="page">${topBar('Play the CPU')}<h2 class="sec">Your Party</h2>${deckPicker()}<h2 class="sec"><label for="foeDeck">CPU’s Party</label></h2><select id="foeDeck"><option value="">Random</option>${D.decks.map(d => `<option value="${d.id}" ${foeDeck === d.id ? 'selected' : ''}>${d.name} (${d.style})</option>`).join('')}</select><div class="stick"><button class="btn go" data-act="cpu">Start Match</button></div></div>`; }
function roomPage() { return `<div class="page">${topBar('Play a Friend')}<div class="split"><div><h2 class="sec">Host</h2><button class="btn go" data-act="create">Create a Room</button></div><form id="joinForm"><h2 class="sec"><label for="code">Join With a Code</label></h2><div class="joinRow"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD"><button class="btn">Join</button></div></form></div><p class="hint">A room holds up to 8 people. The first two in line play, and everyone else watches.</p></div>`; }
// The room: the line, the stands, and the two people up next. Everyone sees it between matches; anyone not playing sees it while the players pick.
function lobby() {
  const picking = st.phase === 'select';
  if (picking && !st.spec) return pickPage();
  const up = st.members.filter(m => picking ? m.seat >= 0 : m.next).sort((a, b) => a.seat - b.seat), line = st.members.filter(m => !up.includes(m) && !m.stand), stands = st.members.filter(m => m.stand && !up.includes(m)), host = st.members.find(m => m.host);
  const tags = m => `${m.me ? '<i>You</i>' : ''}${m.host ? `<i class="hostTag">${ICON.star}Host</i>` : ''}${m.away ? '<i class="awayTag">Away</i>' : ''}`;
  const corner = (m, c) => `<div class="corner ${c} ${m ? '' : 'none'}"><b>${m ? esc(m.name) : 'Open Spot'}</b><span>${m ? tags(m) : ''}${picking && m ? `<i>${m.ready ? 'Ready' : 'Picking'}</i>` : ''}</span></div>`;
  const rows = (l, num) => `<ol class="people">${l.map((m, k) => `<li>${num ? `<em>${k + 1}</em>` : ''}<b>${esc(m.name)}</b>${tags(m)}</li>`).join('')}</ol>`;
  const say = picking ? 'They’re picking their Parties. The match opens here when both are ready.' : up.length < 2 ? 'Send the code to your friends. The match can start once two people are in line.' : st.host ? 'Start the match whenever everyone’s ready.' : `Waiting for ${esc(host.name)} to start the match.`;
  return `<div class="page"><div class="top"><h1>Room</h1><button class="iconBtn" data-act="help" aria-label="How to play">${ICON.help}</button></div><div class="codeBox"><b>${st.code}</b><button class="btn" data-act="copyCode">Copy Code</button></div>
  <h2 class="sec">${picking ? 'Now Playing' : 'Next Match'}</h2><div class="versus">${corner(up[0], 'one')}<span>vs</span>${corner(up[1], 'two')}</div><p class="say">${say}</p>
  <h2 class="sec">In Line</h2>${line.length ? rows(line, 1) : '<p class="hint">Nobody else is waiting. The loser of each match goes to the back of the line.</p>'}
  <h2 class="sec">Spectator Stands</h2>${stands.length ? rows(stands) : '<p class="hint">The stands are empty. People here watch every match and aren’t put in line.</p>'}
  <button class="btn standBtn" data-act="stand">${st.stand ? 'Join the Line' : 'Sit in the Stands'}</button>
  <div class="stick"><button class="btn" data-act="leave">Leave Room</button>${st.host && !picking ? `<button class="btn go" data-act="begin" ${up.length < 2 ? 'disabled' : ''}>Begin Match</button>` : ''}</div></div>`;
}
function pickPage() {
  const f = st.foe;
  return `<div class="page"><div class="top"><h1>Pick a Party</h1></div>
  <p class="say">${f.away ? `${esc(f.name)} lost connection. Their seat is held for 5 minutes.` : `You’re facing <b>${esc(f.name)}</b>, who ${f.ready ? 'is ready.' : 'is still picking.'}`}${st.watching ? ` ${st.watching} watching.` : ''}</p>
  ${deckPicker()}<div class="stick"><button class="btn" data-act="toLobby">Back to Lobby</button><button class="btn ${st.ready ? '' : 'go'}" data-act="ready">${st.ready ? 'Change' : 'Ready'}</button></div></div>`;
}
const tabs = () => `<div class="tabs" role="tablist">${[['decks', 'Parties'], ['cards', 'Servants']].map(([k, n]) => `<button role="tab" id="tab-${k}" aria-selected="${tab === k}" aria-controls="panel" data-tab="${k}">${n}</button>`).join('')}</div>`;
function decksPage() {
  return `<div class="page">${topBar('Servants and Parties')}${tabs()}<div id="panel" role="tabpanel" aria-labelledby="tab-${tab}">${tab === 'cards'
    ? `${filters()}<div class="pool">${pool().map(c => `<button data-card="${c.id}" aria-label="${esc(c.name)}">${cardHTML(c.id, { cost: c.cost, lazy: 1 })}</button>`).join('')}</div>`
    : `${acctLine('page')}<button class="btn go" data-act="newDeck">${ICON.plus}Build a Party</button>${myDecks.length ? `<h2 class="sec">Your Parties</h2><div class="decks">${myDecks.map(d => deckTile(d, 1)).join('')}</div>` : ''}<h2 class="sec">Starter Parties</h2><div class="decks">${D.decks.map(d => deckTile(d, 1)).join('')}</div>`}</div></div>`;
}
const groups = ['All', 'Destroy', 'Discard', 'Ongoing', 'On Reveal', 'Swarm', 'Weaken', 'Control', 'Ramp', 'Move'];
const filters = () => `<div class="filters">${groups.map(g => `<button class="chip ${filter === g ? 'on' : ''}" data-filter="${g}">${g}</button>`).join('')}</div>`;
const pool = () => D.cards.filter(c => filter === 'All' || c.style === filter).sort((a, b) => a.no - b.no);   // FGO number order
// an uploaded scene fills the location; otherwise its FGO emblem or a drawn symbol sits behind the text
const sceneVars = s => { const f = D.frames['stage-' + s.id], v = (k, [x, y, z]) => `--${k}p:${x}% ${y}%;--${k}z:${z / 100};`; return v('s', f.s) + v('f', f.f); };
// A location with several pictures (Imaginary Sea) uses a different one each match; the server picks, so both players see the same.
const sceneOf = s => s.img.scenes ? s.img.scenes[((st && st.view && st.view.pic) || 0) % s.img.scenes.length] : s.img.scene;
const favArt = s => s.img.scene ? `<img class="scene${s.img.scenes ? ' dim' : s.id === 'onigashima' ? ' dusk' : ''}" src="${enc(sceneOf(s))}" alt="" draggable="false" style="${sceneVars(s)}">` : s.img.emblem ? `<img class="emblem ${DARK.has(s.id) ? 'inv' : ''}" src="${enc(s.img.emblem)}" alt="" draggable="false">` : `<svg viewBox="0 0 64 64" aria-hidden="true">${STAGE_ART[s.id] || ''}</svg>`;
function placeSheet() {
  const row = s => { const on = edit.places.includes(s.id); return `<button class="favPick ${on ? 'on' : ''}" data-fav="${s.id}" aria-pressed="${on}"><span class="fav" style="--a:${s.a};--b:${s.b}">${favArt(s)}</span><span><b>${s.name}</b>${s.text}</span></button>`; };
  const box = $('#sheet > div'), at = box && box.querySelector('.favPick') ? box.scrollTop : 0, act = document.activeElement && document.activeElement.dataset.fav;
  sheet(head('Rayshift Points') + `<p class="favCount"><b>${edit.places.length} of 3</b> chosen.${edit.places.length < 3 ? ' Empty spots are filled at random.' : ''}</p>${D.stages.filter(s => s.tier === 'place').map(row).join('')}<h3>Master Missions</h3><p>You can pick one Master Mission at most.</p>${D.stages.filter(s => s.tier === 'mission').map(row).join('')}<div class="stick"><button class="btn go" data-act="close">Done</button></div>`);
  $('#sheet > div').scrollTop = at; if (act) document.querySelector(`[data-fav="${act}"]`).focus({ preventScroll: true });
}
function favourite(id) {
  const k = edit.places.indexOf(id), old = stage[id].tier === 'mission' && edit.places.findIndex(p => stage[p].tier === 'mission');
  if (k >= 0) edit.places.splice(k, 1);
  else if (old !== false && old >= 0) edit.places[old] = id;   // a second mission takes the first one's spot
  else if (edit.places.length >= 3) return toast('You have 3 locations. Take one out first.');
  else edit.places.push(id);
  render(); placeSheet();
}
function editPage() {
  const n = edit.cards.length;
  return `<div class="page">${topBar('Build a Party', 'decks')}<label for="deckName" class="meta">Party Name</label><input id="deckName" maxlength="24" value="${esc(edit.name)}">
  <h2 class="sec">In This Party</h2><div class="pool">${edit.cards.slice().sort((a, b) => card[a].cost - card[b].cost).map(id => `<button data-toggle="${id}" aria-label="Remove ${esc(card[id].name)}">${cardHTML(id, { cost: card[id].cost })}</button>`).join('') || '<p style="grid-column:1/-1">Tap cards below to add them.</p>'}</div>
  <h2 class="sec">Rayshift Points</h2><p class="hint">A match uses 3 of the 6 Rayshift Points you and your opponent bring.</p><div class="favRow">${[0, 1, 2].map(k => { const s = stage[edit.places[k]]; return `<button class="fav ${s ? '' : 'none'}" data-act="places" ${s ? `style="--a:${s.a};--b:${s.b}"` : ''}>${s ? `${favArt(s)}<b>${s.name}</b>` : `${ICON.plus}<b>${edit.places.length ? 'Random' : 'Choose'}</b>`}</button>`; }).join('')}</div>
  <h2 class="sec">Add Cards</h2>${filters()}<div class="pool">${pool().map(c => { const on = edit.cards.includes(c.id); return `<button data-card="${c.id}" aria-label="${esc(c.name)}${on ? ', in this Party' : ''}">${cardHTML(c.id, { cost: c.cost, cls: on ? 'in' : '', lazy: 1 })}</button>`; }).join('')}</div>
  <div class="stick"><span class="count">${n} of 12</span><button class="btn go" data-act="saveDeck">${n === 12 ? 'Save Party' : 'Save Unfinished'}</button></div></div>`;
}

// ---------- battle ----------
const view = () => playing ? playing.view : st.view;
const costIn = (v, u) => v.hand.find(c => c.u === u).cost, plays = () => staged.filter(p => !p.mv && !p.act);
const energyLeft = v => v.energy - plays().reduce((a, p) => a + costIn(v, p.uid), 0);
const locked = () => st.spec || !!playing || st.sent || waiting || st.over;
const planned = u => staged.find(p => p.uid === u);
// my cards at location s as they'll be once my plan happens: moves first, then new cards
function plan(v, s) {
  const out = v.stages[s].me.filter(c => { const p = planned(c.u); return !(p && p.mv); }).map(c => planned(c.u) ? { ...c, plan: 'Activate' } : c);
  for (const p of staged) if (p.mv && p.s === s) out.push({ ...v.stages.flatMap(t => t.me).find(c => c.u === p.uid), plan: 'Moving' });
  for (const p of plays()) if (p.s === s) out.push({ ...v.hand.find(c => c.u === p.uid), staged: 1 });
  return out;
}
const spaceAt = (v, s) => 4 - plan(v, s).length;
const shutTo = (v, s, c) => v.stages[s].no || (v.stages[s].max && c && card[c.i].cost > v.stages[s].max ? 'Only cards that cost 1 to 3 can be played there.' : null);
const laneName = (v, k) => v.stages[k].id ? stage[v.stages[k].id].name : ['Left Location', 'Middle Location', 'Right Location'][k];
function battle() {
  const v = view(), P = playing, lock = locked(), left = lock ? v.energy : energyLeft(v), hot = new Set(P ? P.hot : []);
  const slot = (c, mine) => { if (!c) return '<div class="slot"></div>'; const h = hot.has(c.u) ? `hot ${P.kind}` : '';
    if (c.staged) return `<button class="slot" data-staged="${c.u}" aria-label="${esc(card[c.i].name)}, not played yet">${cardHTML(c.i, { p: c.p, cost: c.cost, cls: 'soon' })}</button>`;
    if (!c.up) return `<div class="slot" data-u="${c.u}"><div class="card back ${mine ? 'mine' : ''}"><img src="${classCard(c.b)}" alt=""></div></div>`;
    const o = { u: c.u, p: c.p, muted: c.m, mask: c.k, can: mine && !lock && !c.plan ? (c.mv ? 'mv' : c.ac ? 'ac' : '') : '', tag: c.plan, eff: c.f, cls: c.plan ? 'soon' : '' };
    return `<button class="slot ${h}" data-look="${c.i}" data-u="${c.u}" aria-label="${esc(card[c.i].name)}, ${c.i === 'hidden' ? 'unknown' : c.p} Power${o.can ? ', can act this turn' : ''}${c.plan ? `, ${c.plan}` : ''}">${cardHTML(c.i, o)}</button>`; };
  const lanes = v.stages.map((s, k) => {
    const mine = lock ? s.me : plan(v, k), d = s.id && stage[s.id], opening = P && P.kind === 'stage' && k === v.turn - 1, tot = (n, m, c) => `<span class="tot ${c} ${(c === 'm' ? s.w > 0 : s.w < 0) ? 'win' : ''}">${n}${s.q ? `<small>${s.id !== 'papermoon' ? `${m} ${{ luluhawa: m === 1 ? 'Card' : 'Cards', tunguska: 'Best', agartha: m === 1 ? 'Class' : 'Classes', chaldea: m === 1 ? 'Trait' : 'Traits', trinity: 'Lawful' }[s.id]}` : 'Lowest Wins'}</small>` : ''}</span>`;
    return `<div class="lane ${opening ? 'lit' : ''} ${s.no && !lock ? 'barred' : ''}" data-lane="${k}"><div class="slots">${[2, 3, 0, 1].map(i => slot(s.foe[i], 0)).join('')}</div>
      <div class="mid">${tot(s.t[1], s.q && s.q[1], 'f')}${d ? `<button class="stage ${d.tier}" data-stage="${d.id}" style="--a:${d.a};--b:${d.b}">${favArt(d)}<b>${d.name}</b><span>${d.text}</span></button>` : `<div class="stage shut"><b>Hidden</b><span>Opens on turn ${k + 1}</span></div>`}${tot(s.t[0], s.q && s.q[0], 'm')}</div>
      <div class="slots my">${[0, 1, 2, 3].map(i => slot(mine[i], 1)).join('')}</div></div>`;
  }).join('');
  const hand = v.hand.filter(c => lock || !staged.some(p => p.uid === c.u));
  const who = n => esc(n ? st.foe.name : st.me), info = P ? esc(P.text) : st.spec ? (st.over ? `Watching from ${who(0)}’s side.` : `Watching from ${who(0)}’s side. ${st.sent && !st.foeSent ? `Waiting for ${who(1)}.` : st.foeSent && !st.sent ? `Waiting for ${who(0)}.` : 'Both players are choosing.'}`) : st.sent || waiting ? `Waiting for ${esc(st.foe.name)}.` : st.foe.away ? `${esc(st.foe.name)} lost connection. Their seat is held for 5 minutes.` : st.foeSent ? `${esc(st.foe.name)} is ready.` : v.charge ? `Your next On Reveal card gets +${v.charge} Power.` : v.first ? 'Your cards flip first this turn.' : `${esc(st.foe.name)}’s cards flip first this turn.`;
  const lines = logLines(), last = lines.filter(l => l.text).pop();
  const nPlay = plays().length, nMove = staged.length - nPlay, parts = [nPlay && `${nPlay} Card${nPlay > 1 ? 's' : ''}`, nMove && `${nMove} Move${nMove > 1 ? 's' : ''}`].filter(Boolean);
  return `<div class="table"><div class="battle"><div class="bar"><div class="who"><b>${esc(st.foe.name)}</b><small>Hand ${v.foe.hand}, Deck ${v.foe.deck}${st.watching ? `, ${st.watching} Watching` : ''}</small></div><span class="turn ${v.turn === v.last ? 'final' : ''}">${v.turn === v.last ? 'Final Turn' : `Turn ${v.turn} of ${v.last}`}</span><button class="iconBtn" data-act="help" aria-label="How to play">${ICON.help}</button>${st.spec ? `<button class="iconBtn" data-act="quit" aria-label="Leave the room">${ICON.close}</button>` : `<button class="iconBtn" data-act="flag" aria-label="Concede">${ICON.flag}</button>`}</div>
  <div class="lanes">${lanes}</div><div class="info" aria-live="polite">${info}</div>
  <div class="hand">${hand.map(c => `<button class="hc ${!lock && c.cost > left ? 'no' : ''}" data-hand="${c.u}" aria-label="${esc(card[c.i].name)}, costs ${c.cost}, ${c.p} Power">${cardHTML(c.i, { p: c.p, cost: c.cost })}</button>`).join('')}</div>
  <div class="foot"><span class="energy" aria-label="${left} Mana">${ICON.mana}${left}</span><button class="btn ${lock && !P ? '' : 'go'}" data-act="${P ? 'skip' : st.over ? 'result' : st.spec ? 'side' : 'end'}" ${!P && !st.over && lock && !st.spec ? 'disabled' : ''}>${P ? 'Skip Ahead' : st.over ? 'See Result' : st.spec ? `Watch ${esc(st.foe.name)}’s Side` : st.sent || waiting ? 'Turn Sent' : parts.length ? `End Turn (${parts.join(', ')})` : 'End Turn'}</button><span class="meta">${v.deck} in Deck<br><span id="clock"></span></span></div>
  <button class="strip" data-act="log">${ICON.log}<b>Turn Log</b><span>${last ? esc(last.text) : 'Nothing yet'}</span></button></div><aside class="logSide" aria-label="Turn log"><h2>Turn Log</h2>${logHTML(lines)}</aside></div>`;
}
const flipsFirst = v => st && st.spec ? `${v.first ? st.me : st.foe.name} flips first.` : v.first ? 'You flip first.' : 'Your opponent flips first.';
// what was never played: the deck in the order it would have been drawn, then the hand
function unused() {
  const v = st.view, whose = st.spec ? `${esc(st.me)}’s` : 'Your', n = v.rest.length;
  const pool = (l, k) => `<div class="pool">${l.map((c, j) => `<button data-rest="${k}${j}" aria-label="${esc(card[c.i].name)}">${cardHTML(c.i, { p: c.p, cost: card[c.i].cost })}</button>`).join('')}</div>`;
  sheet(head(`${whose} Unused Cards`) + `<h3>Still in the Deck</h3>${n ? `<p class="hint">In the order ${st.spec ? 'they' : 'you'} would have drawn them.</p>${pool(v.rest, 'd')}` : '<p class="hint">Every card was drawn.</p>'}
  <h3>Left in Hand</h3>${v.hand.length ? pool(v.hand, 'h') : '<p class="hint">Every card in hand was played.</p>'}<div class="stick"><button class="btn go" data-act="result">Back to Result</button></div>`);
}
function result() {
  const v = st.view, r = st.result, won = r === 'win' ? st.me : st.foe.name;
  sheet(`<div class="res ${st.spec && r === 'lose' ? 'win' : r}"><h2>${st.spec && r !== 'draw' ? `${esc(won)} Wins!` : { win: 'You win!', lose: 'Defeat', draw: 'Draw' }[r]}</h2><p>${st.spec ? (st.conceded ? `${esc(st.conceded === 'me' ? st.me : st.foe.name)} conceded. ` : '') + `${esc(st.me)}’s Power is on the left.` : st.conceded === 'foe' ? `${esc(st.foe.name)} conceded.` : st.conceded === 'me' ? 'You conceded.' : 'Your Power is on the left.'}</p>
  <div class="rows">${v.stages.map(s => `<div><span>${s.id ? stage[s.id].name : 'Hidden Location'}</span><b style="color:var(--${s.w > 0 ? 'good' : s.w < 0 ? 'bad' : 'soft'})">${s.t[0]} to ${s.t[1]}${s.q ? ` <small>${s.w > 0 ? 'Mission Won' : s.w < 0 ? 'Mission Lost' : 'Tied'}</small>` : ''}</b></div>`).join('')}</div>
  <div class="btns">${st.spec ? '<p class="hint">The players choose what happens next.</p>' : `<button class="btn go" data-act="again" ${st.again ? 'disabled' : ''}>${st.again ? `Waiting for ${esc(st.foe.name)}` : st.foeAgain ? `${esc(st.foe.name)} Wants a Rematch. Accept` : 'Rematch'}</button><button class="btn" data-act="redeck">Switch Party</button>${st.cpu ? '' : '<button class="btn" data-act="toLobby">Back to Lobby</button>'}`}<button class="btn" data-act="unused">View Unused Cards</button><button class="btn" data-act="close">Look at the Board</button><button class="btn" data-act="leave">${st.cpu ? 'Leave' : 'Leave Room'}</button></div></div>`);
}
// While a turn is playing out, the log only shows what has already been revealed.
const logLines = () => playing ? st.log.slice(0, playing.n + 1) : st.log;
function logHTML(lines) {
  const turns = []; for (const l of lines) { const t = turns[turns.length - 1]; if (t && t.t === l.t) t.l.push(l); else turns.push({ t: l.t, l: [l] }); }
  return turns.reverse().map(t => `<section><h3>Turn ${t.t}</h3><ul>${t.l.map(l => l.rows ? `<li class="tally">${l.rows.map(x => `<span><i>${esc(x.n)}</i><b class="${x.w > 0 ? 'me' : x.w < 0 ? 'foe' : ''}">${x.t[0]} to ${x.t[1]}</b></span>`).join('')}</li>` : `<li class="${l.w}">${esc(l.text)}</li>`).join('')}</ul></section>`).join('') || '<p>Nothing has happened yet.</p>';
}
const cardFace = Object.assign(id => cardHTML(id, { cost: card[id].cost }), { def: id => card[id] });
const HOLD = { stage: 1250, move: 820, flip: 760, ko: 720, pass: 600, on: 780, fizz: 650, block: 900 };
async function nap(ms) { if (fast) return; await new Promise(r => { playSteps.wake = r; setTimeout(r, ms); }); while (!fast && !$('#sheet').hidden) await new Promise(r => setTimeout(r, 120)); }   // reading a card or the log pauses the action
// announce each turn once
let called = '';
function callTurn(v) { const k = st.match + ':' + v.turn; if (called === k) return; called = k; turnBanner(v); }
async function playSteps(steps, prev) {
  fast = false;
  for (const s of steps) {
    if (fast) break;
    if (s.view.turn !== prev.turn) { playing = { ...s, hot: [], fx: null, kind: '', text: `Turn ${s.view.turn}` }; render(); callTurn(s.view); await nap(s.view.turn === s.view.last ? FINAL_MS - 200 : 1300); if (fast) break; }
    const info = $('.info'); if (info) info.textContent = s.text;
    await nap(fxBefore(s)); if (fast) break;
    const was = snap(); playing = s; render(); fxAfter(s, was, prev, cardFace); prev = s.view;
    await nap(s.fx && s.fx.card ? 1000 : HOLD[s.kind] || 850);
  }
  layer.replaceChildren(); playing = null;
}
let busy = false, told = '';   // told = the match whose result has been shown
// the board just before the first flip: same as the first step, with that step's own card still face down
function before(v, was) { if (was && playSteps.moves) return { ...was, energy: v.energy }; const up = new Set((was ? was.stages : []).flatMap(t => [...t.me, ...t.foe]).map(c => c.u)); return { ...v, stages: v.stages.map((t, k) => ({ ...t, t: was ? was.stages[k].t : t.t, me: t.me.map(c => up.has(c.u) ? c : { u: c.u, i: c.i, up: 0, b: backOf(c) }), foe: t.foe.map(c => up.has(c.u) ? c : { u: c.u, up: 0, b: backOf(c) }) })) }; }
async function onState(s) {
  const first = !st, prevMatch = st && st.match, prevPhase = st && st.phase, prevTurn = st && st.view && st.view.turn, was = st && st.view;
  st = s; waiting = false;
  if (s.phase !== 'battle') { closeSheet(); shown = ''; staged = []; playing = null; return render(); }
  const key = s.match + ':' + s.stepTurn;
  if (s.match !== prevMatch || prevPhase !== 'battle') { closeSheet(); staged = []; if (first && s.stepTurn) shown = key; if (!first) shown = s.match + ':0'; if (!s.stepTurn) shown = key; }
  if (s.view.turn !== prevTurn || s.sent || s.over) { staged = []; }
  staged = staged.filter(p => [...s.view.hand, ...s.view.stages.flatMap(t => t.me)].some(c => c.u === p.uid));
  if (busy) return;
  if (shown !== key && s.steps.length && !s.conceded) { shown = key; busy = true; const m = s.match; if (popCard) closeSheet(); playSteps.moves = s.steps[0].kind === 'move'; playing = { ...s.steps[0], hot: [], fx: null, text: 'Cards are flipping.', kind: '', view: before(s.steps[0].view, was) }; render(); await playSteps(s.steps, playing.view); busy = false; if (st && st.match !== m) { playing = null; } }
  render(); if (st && st.over && st.phase === 'battle') { if (told !== st.match || document.querySelector('#sheet:not([hidden]) .res')) { told = st.match; result(); } else if (st.foeAgain && !st.spec) toast(`${st.foe.name} wants a rematch.`); } else if (st && st.phase === 'battle' && !st.sent) callTurn(st.view);
}
function render() {
  if (!D) return;
  const keep = [...document.querySelectorAll('.filters')].map(e => e.scrollLeft), act = document.activeElement, k = act && ['data-hand', 'data-act', 'data-tab', 'data-filter', 'data-card', 'data-toggle', 'data-deck', 'data-rule', 'data-go'].map(a => act.hasAttribute(a) && `[${a}="${CSS.escape(act.getAttribute(a))}"]`).find(Boolean);
  app.innerHTML = st && st.phase === 'battle' ? battle() : st ? lobby() : { home, rules: home, cpu: cpuPage, room: roomPage, decks: decksPage, edit: editPage }[page]();
  document.querySelectorAll('.filters').forEach((e, i) => { e.scrollLeft = keep[i] || 0; });
  if (k) { const e = app.querySelector(k); if (e) e.focus({ preventScroll: true }); }
}
setInterval(() => { const e = $('#clock'); if (!e || !st || st.left == null || playing || st.over) return; const s = Math.max(0, Math.ceil((st.due - Date.now()) / 1000)); e.textContent = s + 's left'; if (!s && !locked()) endTurn(); }, 250);

function place(u, s) {
  if (locked()) return; const v = st.view, c = v.hand.find(x => x.u === u); if (!c || staged.some(p => p.uid === u)) return;
  if (c.cost > energyLeft(v)) toast(`${card[c.i].name} costs ${c.cost}. You have ${energyLeft(v)} Mana left.`);
  else if (shutTo(v, s, c)) toast(shutTo(v, s, c));
  else if (spaceAt(v, s) <= 0) toast('Your side of that location is full.');
  else staged.push({ uid: u, s });
  if (popCard) closeSheet();
  render();
}
// plan a move or an Activate NP for a card already in play
function use(u, how, s) {
  if (locked()) return closeSheet();
  if (s !== undefined && spaceAt(st.view, s) <= 0) return toast('Your side of that location is full.');
  staged = staged.filter(p => p.uid !== u); staged.push({ uid: u, ...(s === undefined ? {} : { s }), [how]: 1 }); closeSheet(); render();
}
// drop anything that no longer fits, for example after taking back a move that freed a slot
function trim() { const v = st.view; for (const s of [0, 1, 2]) while (spaceAt(v, s) < 0) { const k = staged.findLastIndex(p => p.s === s); if (k < 0) break; staged.splice(k, 1); toast('There was no room left for that, so it’s back in your hand.'); } }
function endTurn() { if (locked()) return; waiting = true; sock.emit('end', { match: st.match, turn: st.view.turn, plays: staged }); render(); }
const myName = () => store.get('name', '');
function openEdit(d) { tab = 'decks'; edit = { id: d.id || 'my' + Date.now(), name: d.name, cards: d.cards.slice(), places: d.places.slice() }; filter = 'All'; go('edit'); }

const bring = () => ({ deck: deckOf(chosen).cards, places: deckOf(chosen).places });
const ACT = { why: () => flipWhy(true), unwhy: () => flipWhy(false),
  places() { placeSheet(); },
  close: closeSheet, help, end: endTurn, skip() { fast = true; if (playSteps.wake) playSteps.wake(); }, result, unused,
  cpu() { sock.emit('cpu', { name: myName(), ...bring(), foe: foeDeck }); }, create() { sock.emit('create', { name: myName() }); },
  ready() { sock.emit('deck', st.ready ? { deck: null } : bring()); },
  async copyCode() { try { await navigator.clipboard.writeText(st.code); toast('Code copied.'); } catch { toast(`The code is ${st.code}.`); } },
  log() { sheet(head('Turn Log') + `<div class="logSheet">${logHTML(logLines())}</div>`); }, turn() { const f = $('.flipper'); f.classList.toggle('back-up'); },
  flag() { if (st.over) return result(); sheet(head('Concede This Match?') + `<p>${esc(st.foe.name)} will win.</p><div class="btns"><button class="btn red" data-act="concede">Concede</button><button class="btn" data-act="close">Keep Playing</button></div>`); },
  concede() { closeSheet(); fast = true; if (playSteps.wake) playSteps.wake(); sock.emit('concede'); }, again() { sock.emit('again'); }, redeck() { if (!st.cpu) return sock.emit('redeck'); page = 'cpu'; sock.emit('leave'); },
  begin() { sock.emit('begin'); }, stand() { sock.emit('stand'); }, toLobby() { sock.emit('lobby'); }, side() { sock.emit('side'); },
  quit() { sheet(head('Leave This Room?') + '<p>You’ll stop watching. You can come back with the room code.</p><div class="btns"><button class="btn red" data-act="leave">Leave Room</button><button class="btn" data-act="close">Keep Watching</button></div>'); },
  leave() { closeSheet(); sock.emit('leave'); },
  newDeck() { openEdit({ name: `Party ${myDecks.length + 1}`, cards: [], places: [] }); },
  async saveDeck() {
    if (edit.busy) return; const d = { id: edit.id, name: edit.name.trim() || 'My Party', cards: edit.cards.slice(), places: edit.places.slice() }; edit.busy = true;
    try { await putDeck(d); } catch (e) { edit.busy = false; return toast(e.message); }
    if (full(d)) { chosen = d.id; store.set('chosen', chosen); } toast(full(d) ? 'Party saved.' : 'Saved. Add more cards before you play it.'); if (!st && page === 'edit') go('decks');
  },
  signin() { acctSheet(false); }, signup() { acctSheet(true); },
  async logout() { try { await api('/api/account/logout', 'POST', {}); } catch (e) { return toast(e.message); } acct.user = null; myDecks = tidy(store.get('decks', [])); if (!allDecks().some(d => d.id === chosen)) chosen = 'destroy'; toast('Signed out.'); render(); },
};
function toggle(id) { const k = edit.cards.indexOf(id); if (k >= 0) edit.cards.splice(k, 1); else if (edit.cards.length >= 12) return toast('A Party holds 12 cards. Take one out first.'); else edit.cards.push(id); closeSheet(); render(); }
let justDragged = false;
// Was a small card tapped on its Power number? The number is tiny on a phone, so a little space around it counts too.
const onPower = (e, b) => { const p = b.querySelector('.pow'); if (!p || !e.clientX) return false; const r = p.getBoundingClientRect(); return e.clientX >= r.left - 5 && e.clientY <= r.bottom + 6; };
document.addEventListener('click', e => {
  if (justDragged) { justDragged = false; return; }
  if (e.target.id === 'sheet') return closeSheet();
  const b = e.target.closest('button'), d = b ? b.dataset : {};
  if (b && b.classList.contains('flipper') && $('#sheet .why') && e.target.closest('[data-why], .pow')) return flipWhy(true);
  if (d.act) return ACT[d.act]();
  if (!b) return;
  if (d.rule) { ruleTab = d.rule; return render(); }
  if (d.go) return go(d.go);
  if (d.tab) { if (tab !== d.tab) { tab = d.tab; filter = 'All'; render(); scrollTo(0, 0); } return; }
  if (d.filter) { filter = d.filter; return render(); }
  if (d.hand) {
    const v = view(), c = v.hand.find(x => x.u === +d.hand), left = locked() ? 0 : energyLeft(v), ok = c.cost <= left;
    const acts = locked() ? '' : ok ? `<div class="where">${v.stages.map((t, k) => `<button class="btn go" data-place="${k}" ${spaceAt(v, k) > 0 && !shutTo(v, k, c) ? '' : 'disabled'}>${laneName(v, k)}</button>`).join('')}</div>` : `<p class="cant">You have ${left} Mana left, and this costs ${c.cost}.</p>`;
    return cardPop(c.i, { p: c.p, cost: c.cost, hand: locked() ? null : c.u, w: c.w || null }, ok && acts ? `<p>Play It At</p>${acts}` : acts, b);
  }
  if (d.place) return place(popCard, +d.place);
  if (d.staged) { const c = view().hand.find(x => x.u === +d.staged); return cardPop(c.i, { p: c.p, cost: c.cost, w: c.w || null, why: onPower(e, b) }, `<button class="btn go" data-unstage="${c.u}">Take Back to Hand</button>`, b); }
  if (d.unstage) { staged = staged.filter(p => p.uid !== +d.unstage); trim(); closeSheet(); return render(); }
  if (d.rest) { const c = (d.rest[0] === 'd' ? st.view.rest : st.view.hand)[+d.rest.slice(1)]; return cardPop(c.i, { p: c.p }, '<button class="btn go" data-act="unused">Back to Unused Cards</button>'); }
  if (d.look) {
    const v = view(), k = v.stages.findIndex(t => [...t.me, ...t.foe].some(x => x.u === +d.u)), c = [...v.stages[k].me, ...v.stages[k].foe].find(x => x.u === +d.u), p = planned(c.u), own = v.stages[k].me.includes(c); let acts = '';
    const lanes = how => `<p>Move To</p><div class="where two">${[0, 1, 2].filter(t => t !== k).map(t => `<button class="btn go" data-use="${c.u}" data-how="${how}" data-to="${t}" ${spaceAt(v, t) > 0 ? '' : 'disabled'}>${laneName(v, t)}</button>`).join('')}</div>`;
    if (own && !locked()) acts = p ? `<button class="btn go" data-unstage="${c.u}">Cancel ${p.mv ? 'Move' : 'Activate'}</button>` : c.mv ? lanes('mv') : c.ac ? (`<button class="btn go" data-use="${c.u}" data-how="act">Activate</button>`) : '';
    return cardPop(d.look, { u: c.u, p: c.p, mask: c.k, eff: c.f, w: c.w || [], a: c.a, why: onPower(e, b) }, acts, b);
  }
  if (d.use) return use(+d.use, d.how, d.to === undefined ? undefined : +d.to);
  if (d.stage) { const s = stage[d.stage]; return sheet(head(s.name) + (s.img.scene ? `<img class="sceneBig" src="${enc(sceneOf(s))}" alt="">` : '') + `<p>${s.text}</p>${s.tier === 'mission' ? '<p class="hint">If the Master Mission is tied, higher total Power wins.</p>' : ''}`); }
  if (d.toggle) return toggle(d.toggle);
  if (d.fav) return favourite(d.fav);
  if (d.card) return cardPop(d.card, {}, page === 'edit' && !st ? `<button class="btn go" data-toggle="${d.card}">${edit.cards.includes(d.card) ? 'Take Out' : 'Add to Party'}</button>` : '', b);
  if (d.copy) { const x = deckOf(d.copy); return openEdit({ name: `${x.name} 2`.slice(0, 24), cards: x.cards, places: x.places }); }
  if (d.edit) return openEdit(deckOf(d.edit));
  if (d.del) { const x = deckOf(d.del); return sheet(head('Delete This Party?') + `<p>${esc(x.name)} will be gone for good.</p><div class="btns"><button class="btn red" data-gone="${esc(d.del)}">Delete</button><button class="btn" data-act="close">Keep It</button></div>`); }
  if (d.gone) { b.disabled = true; return dropDeck(d.gone).then(() => { if (chosen === d.gone) chosen = 'destroy'; closeSheet(); toast('Party deleted.'); render(); }, err => { closeSheet(); toast(err.message); }); }
  if (d.deck) { if (page === 'decks' && !st) { const x = deckOf(d.deck); return sheet(head(esc(x.name)) + (x.plan ? `<p>${x.plan}</p>` : '') + `<p class="favs">${ICON.pin}${x.places.length ? x.places.map(p => `<button class="linky" data-stage="${p}">${stage[p].name}</button>`).join('') : 'Random locations'}</p>` + `<div class="pool" style="margin-top:12px">${x.cards.slice().sort((a, b) => card[a].cost - card[b].cost).map(c => `<button data-card="${c}">${cardHTML(c, { cost: card[c].cost })}</button>`).join('')}</div>`); } chosen = d.deck; store.set('chosen', chosen); if (st && st.ready) sock.emit('deck', bring()); return render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'name') store.set('name', e.target.value); if (e.target.id === 'deckName') edit.name = e.target.value; if (e.target.id === 'foeDeck') foeDeck = e.target.value; });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'acctForm') return sendAcct(e.target); if (e.target.id === 'joinForm') sock.emit('join', { name: myName(), code: $('#code').value }); });
document.addEventListener('keydown', e => { if (e.target.dataset && e.target.dataset.tab && /^Arrow(Left|Right)$/.test(e.key)) { document.querySelector('[data-tab]:not([aria-selected=true])').click(); document.querySelector('[data-tab][aria-selected=true]').focus(); } if (e.key === 'Escape') { if (!$('#sheet').hidden) closeSheet(); } if ('123'.includes(e.key) && popCard && st) place(popCard, e.key - 1); });

// drag a card from hand to a stage
let drag = null;
document.addEventListener('pointerdown', e => { const h = e.target.closest('.hc'); if (h && !locked() && e.button === 0) drag = { u: +h.dataset.hand, x: e.clientX, y: e.clientY, el: h, ghost: null }; justDragged = false; });
document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return; const g = document.createElement('div'); g.className = 'ghost'; g.innerHTML = drag.el.innerHTML; document.body.append(g); drag.ghost = g; drag.el.classList.add('drag'); }
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const l = laneAt(e); document.querySelectorAll('.lane').forEach(x => x.classList.toggle('over', x === l));
});
const laneAt = e => { const t = document.elementFromPoint(e.clientX, e.clientY); return t && t.closest('.lane'); };
function endDrag(e, drop) { if (!drag) return; const d = drag; drag = null; if (!d.ghost) return; d.ghost.remove(); justDragged = true; setTimeout(() => { justDragged = false; }, 50); const l = drop && laneAt(e); if (l) place(d.u, +l.dataset.lane); else render(); }
document.addEventListener('pointerup', e => endDrag(e, true)); document.addEventListener('pointercancel', e => endDrag(e, false));

(async () => {
  app.innerHTML = '<div class="page"><p>Loading Fate/Grail Order. A sleeping server can take up to a minute to wake.</p></div>';
  D = await (await fetch('/api/data')).json();
  for (const c of [...D.cards, ...D.tokens]) card[c.id] = c; for (const s of D.stages) stage[s.id] = s;
  myDecks = tidy(myDecks);
  api('/api/me').then(async r => { acct.on = r.on; if (r.user) await signedIn(r.user, r.decks); }, () => { acct.on = true; toast('Saved Parties can’t be reached right now. You can still play.'); }).then(() => { if (!playing && page !== 'edit' && $('#sheet').hidden && !(document.activeElement && document.activeElement.tagName === 'INPUT')) render(); });
  sock = io({ auth: { pid } });
  sock.on('home', () => { st = null; closeSheet(); render(); });
  sock.on('state', s => { if (s.left != null) s.due = Date.now() + s.left; onState(s); });
  sock.on('notice', t => { waiting = false; toast(t); if (st) render(); });
  sock.on('disconnect', () => toast('Connection lost. Reconnecting.'));
  render();
})();
