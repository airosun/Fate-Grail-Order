// Every servant, Familiar, location and starter Party. Edit numbers and text here; behaviour lives in engine.js.
'use strict';
const fs = require('fs'), path = require('path');

const RULES = { places: 3, deckSize: 12, openingHand: 3, handLimit: 7, slots: 4, turns: 6, turnSeconds: 0 /* 0 = no turn timer */ };
// The rank shown for a card's current Power. min = lowest Power for that rank.
const RANKS = [{ id: 'ex', name: 'EX', min: 10 }, { id: 'a', name: 'A', min: 8 }, { id: 'b', name: 'B', min: 6 }, { id: 'c', name: 'C', min: 4 }, { id: 'd', name: 'D', min: 2 }, { id: 'e', name: 'E', min: -99 }];
// Card colour for each class. Icons are in public/img/classes, class cards in public/img/classcards.
const CLASSES = { Saber: '#2d5aa0', Archer: '#a33a2c', Lancer: '#2f7350', Rider: '#7a4a9c', Caster: '#3f5f9a', Assassin: '#4b4a5e', Berserker: '#8c2f3a', Ruler: '#94701f', Avenger: '#5a2430', 'Moon Cancer': '#8a4672', 'Alter Ego': '#6c3f92', Shielder: '#6a4a78', Foreigner: '#3c4a8c' };
const EXTRA = ['Ruler', 'Avenger', 'Moon Cancer', 'Alter Ego', 'Foreigner', 'Pretender', 'Shielder', 'Beast'];
const metal = stars => stars >= 4 ? 'gold' : stars === 3 ? 'silver' : stars ? 'bronze' : 'black';

// kw: reveal | ongoing | activate | hidden | end | destroyed | discarded | guts | transform | move | cost | null
const C = (id, no, name, cls, stars, style, cost, power, kw, np, text, traits, extra) => ({ id, no, name, cls, stars, metal: metal(stars), style, cost, power, kw, np, text, traits: traits.split(', '), ...extra });
const CARDS = [
  C('mephisto', 35, 'Mephistopheles', 'Caster', 3, 'Destroy', 2, 3, 'reveal', 'Eine Faust: Ticktack Bomb', 'On Reveal: destroy your weakest other card here. If you do, Burn enemy cards here (-1 Power).', 'Earth, Chaotic, Evil, Male', { short: 'Mephisto' }),
  C('angra', 107, 'Angra Mainyu', 'Avenger', 0, 'Destroy', 1, 2, 'destroyed', 'Verg Avesta', 'When Destroyed: Curse the strongest enemy card here (-3 Power).', 'Man, Chaotic, Evil, Male'),
  C('fran', 82, 'Frankenstein', 'Berserker', 4, 'Destroy', 3, 4, 'activate', 'Blasted Tree', 'Activate: destroy this and Burn enemy cards here (-2 Power).', 'Earth, Chaotic, Balanced, Female, Mechanical', { short: 'Fran' }),
  C('spartacus', 50, 'Spartacus', 'Berserker', 1, 'Destroy', 3, 4, 'guts', 'Crying Warmonger', 'Guts: the first time this would be destroyed, it stays with +4 Power instead.', 'Man, Neutral, Balanced, Male, Roman'),
  C('lubu', 49, 'Lu Bu Fengxian', 'Berserker', 3, 'Destroy', 4, 5, 'reveal', 'God Force', 'On Reveal: destroy your weakest other card here. If you do, destroy the weakest enemy card here.', 'Man, Chaotic, Evil, Male, Mechanical', { short: 'Lu Bu' }),
  C('heracles', 47, 'Heracles', 'Berserker', 4, 'Destroy', 5, 7, 'guts', 'God Hand', 'Guts: when this would be destroyed, it stays with +2 Power instead, up to 3 times.', 'Sky, Chaotic, Male, Divine, Greek Mythology Male'),

  C('billy', 105, 'Billy the Kid', 'Archer', 3, 'Discard', 1, 2, 'reveal', 'Thunderer', 'On Reveal: discard a random card from your hand, then draw a card.', 'Man, Chaotic, Balanced, Male, Riding', { short: 'Billy' }),
  C('teach', 25, 'Edward Teach', 'Rider', 2, 'Discard', 2, 4, 'reveal', 'Queen Anne’s Revenge', 'On Reveal: discard the lowest-Cost card in your hand.', 'Man, Chaotic, Evil, Male', { short: 'Blackbeard' }),
  C('emiya', 11, 'EMIYA', 'Archer', 4, 'Discard', 3, 3, 'discarded', 'Unlimited Blade Works', 'When Discarded: join a random location with +1 Power.', 'Man, Neutral, Balanced, Male, Brynhildr’s Beloved'),
  C('jalter', 106, 'Jeanne d’Arc (Alter)', 'Avenger', 5, 'Discard', 4, 4, 'ongoing', 'La Grondement du Haine', 'Ongoing: whenever you discard a card, this gets +2 Power.', 'Man, Chaotic, Evil, Female, Artoria-face', { short: 'Jeanne Alter' }),
  C('karna', 85, 'Karna', 'Lancer', 5, 'Discard', 5, 6, 'reveal', 'Vasavi Shakti', 'On Reveal: discard your hand. +2 Power for each card discarded this way.', 'Sky, Lawful, Good, Male, Divine, Riding, Brynhildr’s Beloved'),
  C('gil', 12, 'Gilgamesh', 'Archer', 5, 'Discard', 6, 8, 'reveal', 'Gate of Babylon', 'On Reveal: put the strongest card you’ve discarded into play here.', 'Sky, Chaotic, Good, Male, Divine, King'),

  C('leonidas', 21, 'Leonidas I', 'Lancer', 2, 'Ongoing', 1, 1, 'ongoing', 'Thermopylae Enomotia', 'Ongoing: your opponent can’t destroy your cards here.', 'Man, Lawful, Balanced, Male, King', { short: 'Leonidas' }),
  C('nero', 5, 'Nero Claudius', 'Saber', 4, 'Ongoing', 3, 3, 'ongoing', 'Laus Saint Claudius', 'Ongoing: your other King and Roman cards here have +2 Power.', 'Man, Chaotic, Good, Female, King, Roman, Riding, Artoria-face', { short: 'Nero' }),
  C('gawain', 123, 'Gawain', 'Saber', 4, 'Ongoing', 4, 6, 'ongoing', 'Excalibur Galatine', 'Ongoing: +3 Power at the middle location.', 'Earth, Lawful, Good, Male, Round Table, Riding, Brynhildr’s Beloved'),
  C('ozy', 118, 'Ozymandias', 'Rider', 5, 'Ongoing', 4, 5, 'ongoing', 'Ramesseum Tentyris', 'Ongoing: your opponent’s On Reveal NPs don’t happen here.', 'Sky, Chaotic, Balanced, Male, Divine, King, Riding, Brynhildr’s Beloved'),
  C('jeanne', 59, 'Jeanne d’Arc', 'Ruler', 5, 'Ongoing', 5, 7, 'ongoing', 'Luminosité Eternelle', 'Ongoing: your Ongoing cards can’t be destroyed, weakened or sealed.', 'Star, Lawful, Good, Female, Artoria-face', { short: 'Jeanne' }),
  C('artoria', 2, 'Artoria Pendragon', 'Saber', 5, 'Ongoing', 6, 8, 'ongoing', 'Excalibur', 'Ongoing: +2 Power for each of your other Ongoing cards in play.', 'Earth, Lawful, Good, Female, King, Dragon, Arthur, Round Table, Riding, Artoria-face', { short: 'Artoria' }),

  C('mozart', 36, 'Wolfgang Amadeus Mozart', 'Caster', 1, 'On Reveal', 1, 1, 'reveal', 'Requiem for Death', 'On Reveal: the next On Reveal card you play gets +2 Power.', 'Star, Neutral, Good, Male, Brynhildr’s Beloved', { short: 'Mozart' }),
  C('andersen', 33, 'Hans Christian Andersen', 'Caster', 2, 'On Reveal', 2, 2, 'reveal', 'Märchen Meines Lebens', 'On Reveal: your weakest other card here gets +3 Power.', 'Man, Lawful, Balanced, Male, Child', { short: 'Andersen' }),
  C('medea', 31, 'Medea', 'Caster', 3, 'On Reveal', 3, 4, 'reveal', 'Rule Breaker', 'On Reveal: Seal the highest-Cost enemy card here.', 'Earth, Neutral, Evil, Female'),
  C('shakespeare', 34, 'William Shakespeare', 'Caster', 2, 'On Reveal', 4, 3, 'reveal', 'First Folio', 'On Reveal: repeat the last On Reveal NP either player used.', 'Man, Neutral, Balanced, Male', { short: 'Shakespeare' }),
  C('waver', 37, 'Zhuge Liang (Lord El-Melloi II)', 'Caster', 5, 'On Reveal', 4, 3, 'reveal', 'Unreturning Formation', 'On Reveal: your other cards here get +1 Power, or +2 if they have the Man trait.', 'Man, Neutral, Good, Male, Brynhildr’s Beloved', { short: 'Zhuge Liang' }),
  C('tamamo', 62, 'Tamamo-no-Mae', 'Caster', 5, 'On Reveal', 6, 5, 'reveal', 'Eightfold Blessing of Amaterasu', 'On Reveal: the On Reveal NPs of your other cards here happen again.', 'Sky, Neutral, Evil, Female, Divine, Wild Beast', { short: 'Tamamo' }),

  C('hundred', 110, 'Hassan of the Hundred Personas', 'Assassin', 3, 'Swarm', 2, 2, 'reveal', 'Zabaniya: Delusional Illusion', 'On Reveal: add a 1-Power Persona to each other location.', 'Man, Lawful, Evil, Female', { short: 'Hundred' }),
  C('gilles', 32, 'Gilles de Rais', 'Caster', 3, 'Swarm', 2, 1, 'end', 'Prelati’s Spellbook', 'End of Turn: add a 1-Power Sea Horror here if there’s room.', 'Man, Chaotic, Evil, Male', { short: 'Gilles' }),
  C('kotarou', 117, 'Fuuma Kotarou', 'Assassin', 3, 'Swarm', 3, 3, 'reveal', 'Immortal Chaos Brigade', 'On Reveal: add two 2-Power Fuuma Ninja here.', 'Man, Chaotic, Evil, Male', { short: 'Kotarou' }),
  C('avicebron', 203, 'Avicebron', 'Caster', 3, 'Swarm', 4, 2, 'reveal', 'Golem Keter Malkuth', 'On Reveal: add a 4-Power Golem to another location.', 'Man, Lawful, Balanced, Male'),
  C('semiramis', 199, 'Semiramis', 'Assassin', 5, 'Swarm', 5, 4, 'reveal', 'Hanging Gardens of Babylon', 'On Reveal: add a 3-Power Dragon Tooth Warrior to each other location.', 'Earth, Lawful, Evil, Female, Divine, King'),
  C('iskandar', 108, 'Iskandar', 'Rider', 5, 'Swarm', 6, 6, 'reveal', 'Ionioi Hetairoi', 'On Reveal: fill your side here with 2-Power Soldiers, then your Familiars in play get +1 Power.', 'Man, Neutral, Good, Male, Divine, King, Riding, Greek Mythology Male, Brynhildr’s Beloved'),

  C('robin', 13, 'Robin Hood', 'Archer', 3, 'Weaken', 2, 2, 'reveal', 'Yew Bow', 'On Reveal: Poison the strongest enemy card here (-2 Power, or -3 if it’s already weakened).', 'Man, Neutral, Good, Male, Brynhildr’s Beloved'),
  C('cursedarm', 40, 'Hassan of the Cursed Arm', 'Assassin', 2, 'Weaken', 3, 4, 'hidden', 'Zabaniya: Delusional Heartbeat', 'Hidden True Name: your opponent sees only a class card. Activate: reveal this and Curse the strongest enemy card here (-3 Power).', 'Man, Lawful, Evil, Male', { short: 'Cursed Arm' }),
  C('jack', 75, 'Jack the Ripper', 'Assassin', 5, 'Weaken', 3, 3, 'reveal', 'Maria the Ripper', 'On Reveal: Curse the strongest enemy card here (-2 Power, or -4 if it has the Female trait).', 'Earth, Chaotic, Evil, Female, Child', { short: 'Jack' }),
  C('medusa', 23, 'Medusa', 'Rider', 3, 'Weaken', 4, 4, 'reveal', 'Blood Fort Andromeda', 'On Reveal: Drain 1 Power from each enemy card here.', 'Earth, Chaotic, Good, Female, Divine, Riding'),
  C('shuten', 112, 'Shuten-Douji', 'Assassin', 5, 'Weaken', 5, 6, 'end', 'Multicolored Poison: Divine Oni’s Liquor', 'End of Turn: Poison enemy cards here (-1 Power).', 'Earth, Chaotic, Evil, Female, Divine, Dragon, Demonic, Oni', { short: 'Shuten' }),
  C('morgan', 309, 'Morgan', 'Berserker', 5, 'Weaken', 6, 8, 'ongoing', 'Roadless Camelot', 'Ongoing: enemy cards here are Cursed (-2 Power, or -3 if they have the Round Table trait).', 'Earth, Lawful, Evil, Female, King, Fae, Artoria-face'),

  C('anastasia', 318, 'Anastasia & Viy', 'Archer', 4, 'Control', 2, 2, 'reveal', 'Snegleto Snegurochka', 'On Reveal: Seal the last card your opponent played here if it costs 3 or less.', 'Man, Chaotic, Summer, Female', { short: 'Anastasia' }),
  C('georgios', 24, 'Georgios', 'Rider', 2, 'Control', 3, 4, 'ongoing', 'Interfectum Dracones', 'Ongoing: enemy NPs that pick one of your cards here pick this instead.', 'Man, Lawful, Good, Male, Riding, Brynhildr’s Beloved'),
  C('kama', 239, 'Kama', 'Assassin', 5, 'Control', 3, 4, 'reveal', 'Kama Sammohana', 'On Reveal: Charm your opponent. They can’t play cards here next turn.', 'Sky, Chaotic, Evil, Female, Divine, Riding'),
  C('vlad', 52, 'Vlad III', 'Berserker', 5, 'Control', 4, 5, 'ongoing', 'Kazikli Bey', 'Ongoing: whenever your opponent plays a card here, it Bleeds (-2 Power).', 'Earth, Chaotic, Evil, Male, King, Brynhildr’s Beloved'),
  C('lip', 164, 'Passionlip', 'Alter Ego', 4, 'Control', 4, 5, 'reveal', 'Brynhildr Romantia', 'On Reveal: destroy the weakest enemy card here if it has 3 or less Power.', 'Earth, Lawful, Balanced, Female, Divine'),
  C('bb', 166, 'BB', 'Moon Cancer', 4, 'Control', 6, 10, 'reveal', 'Cursed Cupid Cleanser', 'On Reveal: turn this location into a different one, never a Master Mission.', 'Man, Chaotic, Good, Female, Mechanical'),

  C('marie', 29, 'Marie Antoinette', 'Rider', 4, 'Ramp', 2, 2, 'reveal', 'Guillotine Breaker', 'On Reveal: +1 Mana next turn.', 'Man, Lawful, Good, Female, Riding', { short: 'Marie' }),
  C('irisviel', 111, 'Irisviel (Dress of Heaven)', 'Caster', 4, 'Ramp', 3, 4, 'reveal', 'Song of Grail', 'On Reveal: restore your weakened cards to their printed Power. +1 Mana next turn.', 'Sky, Chaotic, Good, Female, Divine', { short: 'Irisviel' }),
  C('edison', 103, 'Thomas Edison', 'Caster', 4, 'Ramp', 3, 3, 'reveal', 'World Faith Domination', 'On Reveal: +2 Mana next turn.', 'Man, Lawful, Balanced, Male', { short: 'Edison' }),
  C('siegfried', 6, 'Siegfried', 'Saber', 4, 'Ramp', 5, 9, 'ongoing', 'Balmung', 'Ongoing: this can’t be destroyed or weakened.', 'Earth, Chaotic, Good, Male, King, Dragon, Riding, Brynhildr’s Beloved'),
  C('mordred', 76, 'Mordred', 'Saber', 5, 'Ramp', 6, 10, 'reveal', 'Clarent Blood Arthur', 'On Reveal: the strongest enemy card here gets -3 Power, or -6 if it has the Arthur trait.', 'Earth, Chaotic, Balanced, Female, Dragon, Round Table, Riding, Artoria-face'),
  C('qin', 229, 'Qin Shi Huang', 'Ruler', 5, 'Ramp', 6, 9, 'cost', 'The Dominance Begins', 'Costs 1 less for each Mana you left unspent last turn.', 'Man, Lawful, Good, King', { short: 'Shi Huang Di' }),

  C('ushi', 27, 'Ushiwakamaru', 'Rider', 3, 'Move', 1, 1, 'move', 'Dan-no-Ura Eight-Boat Leap', 'Move: you can move this once each turn.', 'Man, Chaotic, Balanced, Female, Genji, Riding, Brynhildr’s Beloved'),
  C('astolfo', 94, 'Astolfo', 'Rider', 4, 'Move', 2, 3, 'reveal', 'Hippogriff', 'On Reveal: move the last card you played at another location to here with +1 Power.', 'Earth, Chaotic, Good, Riding'),
  C('atalanta', 14, 'Atalanta', 'Archer', 4, 'Move', 3, 3, 'ongoing', 'Phoebus Catastrophe', 'Ongoing: whenever one of your cards moves, the strongest enemy card where it lands gets -1 Power.', 'Earth, Neutral, Evil, Female'),
  C('achilles', 206, 'Achilles', 'Rider', 5, 'Move', 4, 5, 'move', 'Troias Tragoidia', 'Move: you can move this once each turn. When it moves, it gets +1 Power.', 'Earth, Lawful, Balanced, Male, Divine, Riding, Greek Mythology Male, Brynhildr’s Beloved'),
  C('drake', 65, 'Francis Drake', 'Rider', 5, 'Move', 5, 6, 'reveal', 'Golden Wild Hunt', 'On Reveal: move your other cards here to other locations with room and give each +2 Power.', 'Star, Chaotic, Evil, Female, Riding', { short: 'Drake' }),
  C('melusine', 312, 'Mélusine', 'Lancer', 5, 'Move', 5, 5, 'transform', 'Hollow Heart Albion', 'Transform: the first time this moves, become Mélusine (Albion), with 10 Power.', 'Earth, Neutral, Evil, Female, Dragon, Fae, Wild Beast, Brynhildr’s Beloved'),

  // ---------- second set ----------
  C('lancelot', 48, 'Lancelot', 'Berserker', 4, 'Destroy', 3, 4, 'reveal', 'Knight of Owner', 'On Reveal: destroy your weakest other card here and gain its Power.', 'Earth, Lawful, Male, Round Table'),
  C('nitocris', 120, 'Nitocris', 'Caster', 4, 'Destroy', 4, 4, 'reveal', 'Anpu Neb Ta Djeser', 'On Reveal: bring back the last of your servants that was destroyed. They join this location.', 'Earth, Lawful, Good, Female, Divine, King'),
  C('ibaraki', 116, 'Ibaraki-Douji', 'Berserker', 4, 'Discard', 3, 4, 'reveal', 'Great Grudge of Rashomon', 'On Reveal: each player discards a random card from their hand.', 'Earth, Chaotic, Evil, Female, Child, Demonic, Oni', { short: 'Ibaraki' }),
  C('kiritsugu', 109, 'EMIYA (Assassin)', 'Assassin', 4, 'Discard', 5, 6, 'discarded', 'Chronos Rose', 'When Discarded: return to your hand with +2 Power.', 'Man, Chaotic, Evil, Male, Brynhildr’s Beloved', { short: 'EMIYA Assassin' }),
  C('mash', 1, 'Mash Kyrielight', 'Shielder', 4, 'Ongoing', 3, 4, 'ongoing', 'Lord Camelot', 'Ongoing: your other cards here can’t be weakened.', 'Earth, Lawful, Good, Female, Round Table, Riding', { short: 'Mash' }),
  C('boudica', 26, 'Boudica', 'Rider', 3, 'Ongoing', 3, 2, 'ongoing', 'Chariot of Boudica', 'Ongoing: your other cards here have +1 Power.', 'Man, Neutral, Good, Female, King, Riding'),
  C('nursery', 74, 'Nursery Rhyme', 'Caster', 4, 'On Reveal', 2, 2, 'reveal', 'Nursery Rhyme', 'On Reveal: add a copy of the highest-Cost card in your hand to your hand.', 'Man, Neutral, Balanced, Female'),
  C('merlin', 150, 'Merlin', 'Caster', 5, 'On Reveal', 5, 4, 'reveal', 'Garden of Avalon', 'On Reveal: your other servants in play get +1 Power, or +2 if they have the King trait. Familiars don’t count.', 'Earth, Lawful, Good, Male, Round Table'),
  C('tiamat', 376, 'Larva/Tiamat', 'Alter Ego', 5, 'Swarm', 5, 4, 'ongoing', 'Nammu Dur-an-ki', 'Ongoing: your Familiars in play have +1 Power.', 'Star, Chaotic, Evil, Female, Divine, Dragon, Giant, Wild Beast', { short: 'Tiamat' }),
  C('takasugi', 375, 'Takasugi Shinsaku', 'Archer', 5, 'Swarm', 5, 3, 'reveal', 'Super Restoration, Kiheitai', 'On Reveal: add a copy of your strongest Familiar in play to each other location.', 'Man, Chaotic, Good, Male', { short: 'Takasugi' }),
  C('locusta', 378, 'Locusta', 'Assassin', 4, 'Weaken', 1, 1, 'reveal', 'Finis, Fungus', 'On Reveal: Poison the last card your opponent played here (-2 Power).', 'Man, Chaotic, Balanced, Female, Roman'),
  C('baobhan', 311, 'Baobhan Sith', 'Archer', 4, 'Weaken', 4, 4, 'reveal', 'Fetch Failnaught', 'On Reveal: Curse the strongest enemy card at each other location (-2 Power).', 'Earth, Chaotic, Evil, Female, Fae, Demonic, Riding'),
  C('li', 235, 'Li Shuwen (Assassin)', 'Assassin', 5, 'Control', 4, 3, 'reveal', 'Wu Er Da', 'On Reveal: destroy the strongest enemy card here if it has 9 or more Power.', 'Man, Neutral, Evil, Male', { short: 'Li Shuwen' }),
  C('circe', 192, 'Circe', 'Caster', 4, 'Control', 5, 6, 'reveal', 'Metabole Piglets', 'On Reveal: turn the strongest enemy servant here that costs 4 or less into a 1-Power Piglet.', 'Sky, Chaotic, Balanced, Female'),
  C('muramasa', 302, 'Senji Muramasa', 'Saber', 5, 'Ramp', 3, 3, 'reveal', 'Tsumukari Muramasa', 'On Reveal: the highest-Cost card in your hand costs 2 less.', 'Man, Chaotic, Balanced, Male', { short: 'Muramasa' }),
  C('protea', 238, 'Kingprotea', 'Alter Ego', 5, 'Ramp', 4, 3, 'end', 'Airāvata, King Sized', 'End of Turn: this gets +2 Power.', 'Earth, Lawful, Good, Female, Divine, Giant, Mechanical'),
  C('kintoki', 115, 'Sakata Kintoki (Rider)', 'Rider', 4, 'Move', 4, 5, 'move', 'Golden Drive, Good Night', 'Move: you can move this once each turn. When it moves, the strongest enemy card where it lands gets -2 Power.', 'Earth, Lawful, Good, Male, Divine, Genji, Riding, Brynhildr’s Beloved', { short: 'Kintoki' }),
  C('xuanzang', 113, 'Xuanzang Sanzang', 'Caster', 5, 'Move', 4, 5, 'reveal', 'Five Elements Mountain Buddha Palm', 'On Reveal: push the strongest enemy card here to another location with room.', 'Man, Lawful, Good, Female, Divine', { short: 'Xuanzang' }),

  // ---------- third set ----------
  C('yu', 230, 'Yu Mei-ren', 'Assassin', 4, 'Destroy', 2, 3, 'destroyed', 'Eternal Lament', 'When Destroyed: come back at another location with room, with +1 Power.', 'Earth, Lawful, Evil, Female, Demonic'),
  C('barghest', 310, 'Barghest', 'Saber', 4, 'Destroy', 4, 6, 'ongoing', 'Black Dog Galatine', 'Ongoing: whenever one of your cards is destroyed, this gets +2 Power.', 'Earth, Chaotic, Good, Female, Fae, Wild Beast, Brynhildr’s Beloved'),
  C('sugitani', 395, 'Sugitani Zenjubou', 'Archer', 3, 'Discard', 3, 4, 'reveal', 'Two Shots Fired', 'On Reveal: discard up to two random cards. The strongest enemy card here gets -2 Power for each.', 'Man, Neutral, Balanced', { short: 'Sugitani' }),
  C('nitoalter', 370, 'Nitocris (Alter)', 'Avenger', 5, 'Discard', 5, 6, 'ongoing', 'Neferu Swen Anubis', 'Ongoing: +1 Power for each of your servants that was discarded or destroyed and hasn’t come back.', 'Sky, Chaotic, Evil, Female, Divine, King', { short: 'Nitocris Alter' }),
  C('romulus', 22, 'Romulus', 'Lancer', 3, 'Ongoing', 4, 4, 'ongoing', 'Magna Voluisse Magnum', 'Ongoing: your other cards in play that cost 1 or 2 have +1 Power.', 'Star, Chaotic, Balanced, Male, King, Roman'),
  C('lancer', 119, 'Artoria Pendragon (Lancer)', 'Lancer', 5, 'Ongoing', 5, 5, 'ongoing', 'Rhongomyniad', 'Ongoing: +2 Power for each enemy card here.', 'Sky, Lawful, Good, Female, Arthur, Artoria-face, Dragon, King, Riding, Round Table', { short: 'Artoria Lancer' }),
  C('chiron', 207, 'Chiron', 'Archer', 4, 'On Reveal', 3, 3, 'reveal', 'Antares Snipe', 'On Reveal: cards in your hand get +1 Power.', 'Sky, Lawful, Good, Male, Divine, Greek Mythology Male'),
  C('davinci', 320, 'Leonardo da Vinci (Ruler)', 'Ruler', 4, 'On Reveal', 3, 2, 'reveal', 'Dinosaur Summer Goodbye', 'On Reveal: draw 2 cards.', 'Man, Lawful, Summer, Female, Child, Riding', { short: 'Da Vinci' }),
  C('ortlinde', 361, 'Ortlinde', 'Assassin', 4, 'Swarm', 4, 2, 'reveal', 'Fylgja Valkyrie', 'On Reveal: add a 2-Power Valkyrie to each location with room.', 'Sky, Lawful, Summer, Female, Divine'),
  C('huyan', 365, 'Huyan Zhuo', 'Assassin', 5, 'Swarm', 3, 2, 'ongoing', 'Empusa Chain Tempest', 'Ongoing: +1 Power for each of your Familiars in play.', 'Man, Chaotic, Evil, Female, Demonic, Riding, Wild Beast, Brynhildr’s Beloved'),
  C('diarmuid', 71, 'Diarmuid Ua Duibhne', 'Lancer', 3, 'Weaken', 3, 3, 'reveal', 'Gáe Dearg & Gáe Buidhe', 'On Reveal: the strongest and weakest enemy cards here Bleed (-2 Power).', 'Earth, Lawful, Balanced, Male, Brynhildr’s Beloved', { short: 'Diarmuid' }),
  C('kagekiyo', 303, 'Taira-no-Kagekiyo', 'Avenger', 5, 'Weaken', 4, 4, 'ongoing', 'Fleeting World, Fleeting Might', 'Ongoing: enemy cards at every location that are already weakened are Cursed (-1 Power).', 'Earth, Chaotic, Evil, Female, Genji, Brynhildr’s Beloved', { short: 'Kagekiyo' }),
  C('caren', 305, 'Amor (Caren)', 'Ruler', 5, 'Control', 2, 2, 'reveal', 'The Greatest Hits: “Calling Agape”', 'On Reveal: a random card in your opponent’s hand costs 1 more.', 'Sky, Lawful, Good, Female, Divine, Roman', { short: 'Caren' }),
  C('gensai', 453, 'Kawakami Gensai', 'Assassin', 5, 'Control', 4, 4, 'reveal', 'Sword-Unsheathing - Might of Heaven', 'On Reveal: destroy the strongest enemy card here that’s already weakened.', 'Man, Chaotic, Evil, Female', { short: 'Gensai' }),
  C('kukulkan', 373, 'Kukulkan', 'Foreigner', 5, 'Ramp', 3, 2, 'reveal', 'Kinich Ahau Impact', 'On Reveal: +1 Mana every turn for the rest of the match.', 'Star, Lawful, Good, Female'),
  C('xiangyu', 226, 'Xiang Yu', 'Berserker', 5, 'Ramp', 5, 11, 'ongoing', 'Mountainous Strength, Conquering Might', 'Ongoing: you can’t play more cards here.', 'Man, Lawful, Balanced, Male, Giant, Mechanical'),
  C('redhare', 231, 'Red Hare', 'Rider', 3, 'Move', 3, 2, 'move', 'Imitation God Force', 'Move: you can move this once each turn. When it moves, your other cards where it lands get +1 Power.', 'Earth, Neutral, Balanced, Male, Riding, Wild Beast, Brynhildr’s Beloved'),
  C('noah', 452, 'Nemo/Noah', 'Rider', 5, 'Move', 5, 6, 'reveal', 'Noah’s Ark', 'On Reveal: move your weakest card from each other location to here and give each +2 Power.', 'Star, Lawful, Good, Male, Divine, Riding, Brynhildr’s Beloved', { short: 'Noah' }),
];

// Transformed versions keep their class and traits and don't count as Familiars.
const F = (id, from, name, power, short) => ({ ...CARDS.find(c => c.id === from), id, name, short, power, kw: null, np: null, text: '', form: from });
const FORMS = [{ ...F('albion', 'melusine', 'Mélusine (Albion)', 10, 'Albion'), color: '#7c9cc4' }];
// Familiars can't go in a Party. sym = the symbol drawn if there's no picture. file = the start of its picture's name, if it isn't the Familiar's own name.
const T = (id, name, power, color, sym, extra) => ({ id, name, cls: null, stars: null, metal: 'gold', cost: null, power, color, sym, kw: null, np: null, text: '', traits: [], token: true, ...extra });
const TOKENS = [
  T('persona', 'Persona', 1, '#77759a', 'mask', { file: 'hassan' }), T('horror', 'Sea Horror', 1, '#7d62a6', 'swirl', { short: 'Horror' }), T('ninja', 'Fuuma Ninja', 2, '#a05560', 'star', { short: 'Ninja' }), T('golem', 'Golem', 4, '#5c6f86', 'gear'),
  T('dtw', 'Dragon Tooth Warrior', 3, '#4c4a5e', 'skull', { short: 'Warrior' }), T('soldier', 'Soldier', 2, '#5a7396', 'sword'), T('traumsoldier', 'Traum Soldier', 2, '#8a5a4c', 'sword', { short: 'Soldier' }), T('wyvern', 'Wyvern', 3, '#6f86a8', 'wing'), T('piglet', 'Piglet', 1, '#b0788c', 'heart'), T('valkyrie', 'Valkyrie', 2, '#c0705e', 'wing'),
];
// What an opponent sees in place of a servant with a Hidden True Name.
const HIDDEN = { id: 'hidden', name: 'Hidden Assassin', short: 'Hidden', cls: 'Assassin', stars: 2, metal: 'bronze', cost: null, power: 0, kw: null, np: null, traits: [], text: 'This servant’s True Name is hidden. Its Power isn’t counted in the total you see.', hidden: true };

const S = (id, name, tier, text, a, b) => ({ id, name, tier, text, a, b });
const STAGES = [
  S('fuyuki', 'Fuyuki', 'place', 'The first card each player plays here is destroyed.', '#b8482a', '#3a1420'),
  S('orleans', 'Orleans', 'place', 'When this opens, add a 3-Power Wyvern to each side.', '#5f8f45', '#26402f'),
  S('septem', 'Septem', 'place', 'Cards here have +1 Power.', '#b08f35', '#5a3b20'),
  S('okeanos', 'Okeanos', 'place', 'The first time you play a card here, draw a card.', '#2f86b0', '#173a5c'),
  S('london', 'London', 'place', 'Cards here have -1 Power.', '#7a7f8c', '#33363f'),
  S('america', 'E Pluribus Unum', 'place', 'If you play a card here, get +1 Mana next turn.', '#8a5aa8', '#3b2550'),
  S('camelot', 'Camelot', 'place', 'Ongoing cards here have +2 Power.', '#b84a48', '#4d1f30'),
  S('babylonia', 'Babylonia', 'place', 'Familiars here have +2 Power.', '#a08a4a', '#40341f'),
  S('solomon', 'Solomon', 'place', 'On Reveal NPs happen twice here.', '#b89a30', '#241c3c'),
  S('shinjuku', 'Shinjuku', 'place', 'Cards that move here get +2 Power.', '#3a6fa8', '#151d38'),
  S('shimosa', 'Shimousa', 'place', 'Sabers here have +2 Power.', '#4a80b0', '#3d1c2c'),
  S('salem', 'Salem', 'place', 'On Reveal NPs don’t happen here.', '#4f7f98', '#1a2836'),
  S('seraph', 'SE.RA.PH', 'place', 'Extra-class servants here have +2 Power.', '#2f6fd0', '#141d4c'),
  S('russia', 'Anastasia', 'place', 'End of turn: the strongest card on each side here gets +1 Power.', '#6f9cc0', '#2a3a58'),
  S('gotter', 'Götterdämmerung', 'place', 'Only cards that cost 1 to 3 can be played here.', '#a05a48', '#2a2038'),
  S('sin', 'SIN', 'place', 'Cards here can’t be destroyed.', '#4a8f80', '#1c3a40'),
  S('yuga', 'Yuga Kshetra', 'place', 'The first time you play a card here, discard a random card to give it +3 Power.', '#8f6ab0', '#2c1e4a'),
  S('atlantis', 'Atlantis', 'place', 'No cards can be played here after turn 4.', '#2f7f9c', '#0f2a44'),
  S('olympus', 'Olympus', 'place', 'Cards here that cost 5 or more have +3 Power.', '#b0a070', '#3a4668'),
  S('avalon', 'Avalon le Fae', 'place', 'Cards here can’t be weakened.', '#6a9f70', '#28355c'),
  S('mictlan', 'Nahui Mictlan', 'place', 'After turn 4, each player returns one of their destroyed cards here at random.', '#5a9a4a', '#1f3524'),
  S('id', 'Id', 'place', 'Cards can’t move away from here.', '#5a4a7c', '#19142c'),
  S('archetype', 'Archetype Inception', 'place', 'Familiars can’t be added here.', '#b07a9c', '#3a2850'),
  S('ogawa', 'Ogawa Apartments', 'place', 'Cards here with the Evil trait have +2 Power.', '#a03c50', '#2c1230'),
  S('honnouji', 'Honnouji', 'place', 'End of turn: the weakest card on each side here is Burned (-1 Power).', '#d0662c', '#48161c'),
  S('kumano', 'Kumano Hot Springs', 'place', 'End of turn: weakened cards here are restored to their printed Power.', '#4f9a8c', '#1f3f4c'),
  S('csejte', 'Csejte Castle', 'place', 'Cards here with the Female trait have +1 Power.', '#b04a70', '#38183c'),
  S('traum', 'Traum', 'place', 'End of turn: the player with less Power here adds a 2-Power Traum Soldier here.', '#a85a3c', '#2c2030'),
  S('yamatai', 'Yamatai', 'place', 'Cards here with the Divine trait have +2 Power.', '#c08a4a', '#44283c'),
  S('onigashima', 'Lilim Harlot', 'place', 'Cards here that cost 1 or 2 have +2 Power.', '#a8486a', '#2c1838'),   // was Onigashima; the id stays so saved Parties keep working
  S('vegas', 'Las Vegas', 'place', 'When you play a card here, it gets +3 or -1 Power at random.', '#c8953a', '#3a1c48'),
  S('imaginary', 'Imaginary Sea', 'place', 'You can move each of your cards away from here once per turn.', '#3a5f9c', '#101638'),
  S('agartha', 'Agartha', 'mission', 'Master Mission: have the most different classes here.', '#4a8fa8', '#17324c'),
  S('chaldea', 'Chaldea', 'mission', 'Master Mission: have the most different traits here.', '#7f9cb8', '#2c4260'),
  S('tunguska', 'Tunguska Sanctuary', 'mission', 'Master Mission: have the single strongest card here.', '#a8483c', '#341830'),
  S('luluhawa', 'Luluhawa', 'mission', 'Master Mission: have the most cards here.', '#2f9ca8', '#1c4a70'),
  S('papermoon', 'Paper Moon', 'mission', 'Master Mission: have the lowest Power here, with at least one card.', '#6a70b8', '#1c1c44'),
  S('trinity', 'Trinity Metatronius', 'mission', 'Master Mission: have the most cards with the Lawful trait here.', '#b0a068', '#3c3250'),
];

// places = the Party's 3 Rayshift Points
const DECKS = [
  { id: 'destroy', name: 'Mad Enhancement', style: 'Destroy and Weaken', plan: 'Sacrifice small cards to hurt your opponent, and let Heracles and Spartacus grow from every blow.', face: 'heracles', places: ['mictlan', 'honnouji', 'tunguska'], cards: ['angra', 'mephisto', 'hundred', 'robin', 'spartacus', 'fran', 'jack', 'lubu', 'medusa', 'heracles', 'shuten', 'mordred'] },
  { id: 'discard', name: 'King’s Treasury', style: 'Discard and Ramp', plan: 'Throw cards away to feed Jeanne Alter, build up Mana, and pull your best discard back out with Gilgamesh.', face: 'gil', places: ['yuga', 'america', 'olympus'], cards: ['billy', 'teach', 'marie', 'emiya', 'edison', 'irisviel', 'jalter', 'lip', 'karna', 'siegfried', 'gil', 'qin'] },
  { id: 'ongoing', name: 'Knights and Kings', style: 'Ongoing and Control', plan: 'Stack Ongoing NPs, guard them with Jeanne, and finish with Artoria.', face: 'artoria', places: ['camelot', 'septem', 'trinity'], cards: ['leonidas', 'andersen', 'nero', 'mash', 'boudica', 'georgios', 'gawain', 'ozy', 'waver', 'jeanne', 'merlin', 'artoria'] },
  { id: 'move', name: 'Wild Hunt', style: 'Move and Weaken', plan: 'Keep your cards moving so Atalanta’s arrows never stop, and bring out Albion when it counts.', face: 'melusine', places: ['shinjuku', 'solomon', 'luluhawa'], cards: ['ushi', 'mozart', 'astolfo', 'robin', 'anastasia', 'atalanta', 'emiya', 'achilles', 'medusa', 'drake', 'melusine', 'bb'] },
  { id: 'swarm', name: 'Army of the King', style: 'Swarm', plan: 'Fill every location with Familiars, then let Iskandar lead them all.', face: 'iskandar', places: ['babylonia', 'orleans', 'septem'], cards: ['leonidas', 'marie', 'andersen', 'hundred', 'gilles', 'kotarou', 'nero', 'avicebron', 'waver', 'semiramis', 'jeanne', 'iskandar'] },
  { id: 'weaken', name: 'Night Raid', style: 'Weaken and Control', plan: 'Poison and Curse everything your opponent plays, and shut the door behind them with Kama and Vlad.', face: 'morgan', places: ['london', 'ogawa', 'fuyuki'], cards: ['robin', 'anastasia', 'kama', 'jack', 'cursedarm', 'medea', 'vlad', 'medusa', 'lip', 'shuten', 'morgan', 'bb'] },
  { id: 'reveal', name: 'Mage’s Association', style: 'On Reveal', plan: 'Chain On Reveal NPs, repeat the best one with Shakespeare, and set them all off again with Tamamo.', face: 'tamamo', places: ['solomon', 'okeanos', 'agartha'], cards: ['mozart', 'andersen', 'marie', 'robin', 'anastasia', 'jack', 'shakespeare', 'waver', 'avicebron', 'medusa', 'irisviel', 'tamamo'] },
  { id: 'grave', name: 'Book of the Dead', style: 'Destroy', plan: 'Sacrifice your own servants for Power, then let Nitocris bring one back.', face: 'nitocris', places: ['mictlan', 'vegas', 'ogawa'], cards: ['angra', 'mephisto', 'hundred', 'lancelot', 'spartacus', 'fran', 'nitocris', 'lubu', 'li', 'heracles', 'siegfried', 'mordred'] },
  { id: 'blades', name: 'Countless Blades', style: 'Discard and Ramp', plan: 'Discard the EMIYAs so they come back stronger, and use Muramasa to play your biggest card early.', face: 'kiritsugu', places: ['yuga', 'america', 'onigashima'], cards: ['billy', 'teach', 'nursery', 'marie', 'emiya', 'ibaraki', 'muramasa', 'jalter', 'kiritsugu', 'karna', 'gil', 'qin'] },
  { id: 'mother', name: 'Sea of Life', style: 'Swarm and Ongoing', plan: 'Flood the board with Familiars, then raise them all with Tiamat, Boudica and Iskandar.', face: 'tiamat', places: ['babylonia', 'traum', 'luluhawa'], cards: ['leonidas', 'hundred', 'gilles', 'kotarou', 'boudica', 'mash', 'avicebron', 'tiamat', 'semiramis', 'takasugi', 'circe', 'iskandar'] },
  { id: 'journey', name: 'Journey to the West', style: 'Move and Control', plan: 'Ride all over the board, shove your opponent’s best cards out of place, and keep Kingprotea growing.', face: 'xuanzang', places: ['imaginary', 'shinjuku', 'yamatai'], cards: ['ushi', 'locusta', 'astolfo', 'atalanta', 'achilles', 'kintoki', 'xuanzang', 'baobhan', 'protea', 'circe', 'drake', 'melusine'] },
  { id: 'lament', name: 'Eternal Lament', style: 'Destroy and Discard', plan: 'Yu Mei-ren never stays dead. Keep destroying your own cards to feed Barghest and Nitocris Alter.', face: 'yu', places: ['mictlan', 'ogawa', 'vegas'], cards: ['angra', 'yu', 'mephisto', 'lancelot', 'spartacus', 'fran', 'sugitani', 'barghest', 'lubu', 'heracles', 'nitoalter', 'mordred'] },
  { id: 'school', name: 'Chiron’s Lessons', style: 'On Reveal and Ramp', plan: 'Train the cards in your hand, draw more with Da Vinci, and use Kukulkan’s Mana to play them all.', face: 'chiron', places: ['okeanos', 'america', 'solomon'], cards: ['mozart', 'marie', 'caren', 'andersen', 'chiron', 'davinci', 'kukulkan', 'muramasa', 'waver', 'merlin', 'lancer', 'qin'] },
  { id: 'valkyrie', name: 'Daughters of Odin', style: 'Swarm', plan: 'Call Familiars everywhere, chain them to Huyan Zhuo, and lift the whole army at the end.', face: 'ortlinde', places: ['babylonia', 'traum', 'luluhawa'], cards: ['leonidas', 'hundred', 'gilles', 'marie', 'kotarou', 'huyan', 'boudica', 'ortlinde', 'romulus', 'tiamat', 'takasugi', 'iskandar'] },
  { id: 'grudge', name: 'Heike’s Grudge', style: 'Weaken and Control', plan: 'Wound every enemy card, let Kagekiyo make it worse, and have Gensai finish off the biggest one.', face: 'kagekiyo', places: ['ogawa', 'london', 'fuyuki'], cards: ['locusta', 'robin', 'caren', 'diarmuid', 'jack', 'medusa', 'kagekiyo', 'gensai', 'baobhan', 'lancer', 'shuten', 'mordred'] },
  { id: 'ark', name: 'Noah’s Ark', style: 'Move and Ramp', plan: 'Ride ahead with Red Hare and Kintoki, hold one location with Xiang Yu, and gather everyone else onto the Ark.', face: 'noah', places: ['imaginary', 'shinjuku', 'america'], cards: ['ushi', 'astolfo', 'atalanta', 'redhare', 'kukulkan', 'achilles', 'kintoki', 'xuanzang', 'noah', 'melusine', 'xiangyu', 'bb'] },
];

// ---------- art ----------
// Two pictures per card. public/img/full holds the full card art, public/img/face the portrait used on small cards.
// Name files after the card ("Artoria Pendragon.png"), its short name, or its id. Capitals, spaces, accents and symbols don't matter, and png, jpg and webp all work.
const key = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function folder(d) { const out = {}; let l = []; try { l = fs.readdirSync(path.join(__dirname, '../public/img', d)); } catch {} for (const f of l) { const m = f.match(/^(.+)\.(png|webp|jpe?g)$/i); if (m && (!out[key(m[1])] || !/webp$/i.test(f))) out[key(m[1])] = `${d}/${f}`; } return out; }
function art() {
  const full = folder('full'), face = folder('face'), sum = folder('summons'), loc = folder('locations'), emb = folder('emblems'), find = (l, c) => l[key(c.name)] || l[key(c.short0 || c.short || '')] || l[key(c.id)] || null;
  const cards = {}, stages = {};
  for (const c of [...CARDS, ...FORMS, ...TOKENS]) { const b = c.form && CARDS.find(x => x.id === c.form); cards[c.id] = { full: find(full, c) || (b && find(full, b)), face: find(face, c) || (b && !find(full, c) && find(face, b)) || null }; }
  // Summons: every picture whose name starts with the Familiar's name is a variant, and the game picks one at random for each copy.
  for (const c of [...FORMS, ...TOKENS]) { const k = key(c.file || c.name), l = Object.keys(sum).filter(f => f.startsWith(k)).sort().map(f => sum[f]); if (l.length) cards[c.id].summons = l; }
  for (const s of STAGES) { const k = key(s.name), many = Object.keys(loc).filter(f => f.startsWith(k) && f !== k).sort().map(f => loc[f]); stages[s.id] = { scene: loc[k] || many[0] || null, emblem: emb[k] || null, ...(!loc[k] && many.length > 1 ? { scenes: many } : {}) }; }   // several numbered pictures: each match uses a different one
  return { cards, stages, effects: Object.values(folder('effects')).map(f => path.basename(f, path.extname(f)).toLowerCase()) };
}
// Where the face is in each full picture: [x %, y %, zoom %]. Only used on small cards until that servant's portrait is uploaded.
const FACES = require('./faces.json');
// How each picture sits in its frame, set in the framing studio (tools/framing-studio) and saved in frames.json. [x, y, zoom] for each view:
//   servants    s = small card (portrait), f = full card (full art), b and d = home screen buttons on a phone and a computer (full art)
//   sum-<file>  s = small card, f = full card
//   stage-<id>  s = on a phone, f = on a computer
// A servant can also have n, the short name on small cards.
// Servants and locations always fill their frame: x and y (%) say which part shows, and 100 is no zoom. Summons are cut-outs: x and y (%) are where the middle sits, and zoom is the size.
const spriteId = file => 'sum-' + key(path.basename(file, path.extname(file)));
function frames() {
  const saved = require('./frames.json'), a = art(), out = {}, put = (id, base) => { out[id] = { ...base, ...saved[id] }; };
  for (const c of CARDS) { const [x, y] = FACES[c.id] || [50, 22]; put(c.id, { s: [50, 22, 100], f: [50, 0, 100], b: [x, y, 100], d: [x, y, 100] }); }
  for (const c of [...FORMS, ...TOKENS]) for (const f of a.cards[c.id].summons || []) put(spriteId(f), { s: [50, 53, 94], f: [50, 56, 94] });
  for (const s of STAGES) if (a.stages[s.id].scene) put('stage-' + s.id, { s: [50, 50, 100], f: [50, 50, 100] });
  return out;
}

// what follows a colon starts with a capital: "On Reveal: Destroy..."
for (const c of [...CARDS, ...STAGES]) c.text = c.text.replace(/: ([a-z])/g, (_, x) => ': ' + x.toUpperCase());

// short names set in the framing studio (art files can still be named after the original one)
for (const c of [...CARDS, ...FORMS]) { const n = (require('./frames.json')[c.id] || {}).n; if (n) { c.short0 = c.short || c.name; c.short = n; } }

const byId = {}; for (const c of [...CARDS, ...FORMS, ...TOKENS, HIDDEN]) byId[c.id] = c;
const stageById = {}; for (const s of STAGES) stageById[s.id] = s;
const validDeck = d => Array.isArray(d) && d.length === RULES.deckSize && new Set(d).size === d.length && d.every(id => CARDS.some(c => c.id === id));
// a Party's Rayshift Points: up to 3 different locations, with one Master Mission at most
const validPlaces = p => Array.isArray(p) && p.length <= RULES.places && new Set(p).size === p.length && p.every(id => typeof id === 'string' && Object.hasOwn(stageById, id)) && p.filter(id => stageById[id].tier === 'mission').length <= 1;
module.exports = { RULES, RANKS, CLASSES, EXTRA, CARDS, FORMS, TOKENS, HIDDEN, STAGES, DECKS, FACES, byId, stageById, validDeck, validPlaces, art, frames, spriteId };
