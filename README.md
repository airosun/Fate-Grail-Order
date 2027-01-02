# Fate/Grail Order

A 1v1 card battler with FGO servants. Claim two of three Holy Grails after six turns. Both Masters choose at once, then the cards flip.

    npm install
    npm start          # http://localhost:3000
    npm test           # rule checks plus 4000 random matches
    npm run balance    # CPU vs CPU with the starter Parties

Built from the Konoha Clash code.

| File | What it holds |
| --- | --- |
| `src/cards.js` | Every servant, Familiar, location, starter Party and match setting. Change numbers, traits and text here. |
| `src/engine.js` | The rules. NPs are in `REVEAL`, `compute`, `destroy`, `activate` or the end of `reveal`. |
| `src/ai.js` | The CPU opponent. |
| `src/accounts.js` | Sign-in and saved Parties. |
| `src/faces.json` | Where the face is in each full picture, used until a portrait is uploaded. |
| `server.js` | Rooms, reconnects and match flow. |
| `public/app.js` | Menus, battle screen, card pop-up and turn log. |
| `public/fx.js` | Battle animations. Each NP's symbol, colour and motion is one line in `FX`. |

## Rulings

- Whoever is winning flips first: more Grails, then total Power, then a coin flip. Moves happen before any card flips.
- Mephistopheles and Lu Bu destroy your weakest other card. Ties go to the most recent one. If Guts, Siegfried, Jeanne or SIN saves it, nothing else happens.
- Shakespeare repeats the last On Reveal NP used by anyone except another Shakespeare.
- Georgios takes any enemy NP that picks a single card on his side. NPs that hit every card still hit every card.
- Jeanne protects your Ongoing cards from destruction, weakening and Seals, including from locations. She protects herself too.
- A Hidden True Name's Power always counts, but your opponent sees "?" and a total without it. Sealing the card reveals it. The CPU isn't fooled.
- If a Master Mission is tied, higher total Power wins it. A match has one at most.

## Art

Each card has two pictures:

- `public/img/face`: the FGO face portrait, shown on small cards. Square pictures work best.
- `public/img/full`: the full card art, shown when a card is opened. 512 by 724 fits exactly.

Location pictures go in `public/img/locations`. Wide pictures around 1000 pixels across work best. Until one is there, the game shows the FGO emblem from `public/img/emblems` or a drawn symbol.

Name each file as listed below, as png, jpg or webp. Capitals, spaces, accents and symbols don't matter. An uploaded png or jpg replaces a webp of the same name.

| No. | Servant | File name |
| --- | --- | --- |
| 1 | Mash Kyrielight | Mash Kyrielight |
| 2 | Artoria Pendragon | Artoria Pendragon |
| 5 | Nero Claudius | Nero Claudius |
| 6 | Siegfried | Siegfried |
| 11 | EMIYA | EMIYA |
| 12 | Gilgamesh | Gilgamesh |
| 13 | Robin Hood | Robin Hood |
| 14 | Atalanta | Atalanta |
| 21 | Leonidas I | Leonidas I |
| 22 | Romulus | Romulus |
| 23 | Medusa | Medusa |
| 24 | Georgios | Georgios |
| 25 | Edward Teach | Edward Teach |
| 26 | Boudica | Boudica |
| 27 | Ushiwakamaru | Ushiwakamaru |
| 29 | Marie Antoinette | Marie Antoinette |
| 31 | Medea | Medea |
| 32 | Gilles de Rais | Gilles de Rais |
| 33 | Hans Christian Andersen | Hans Christian Andersen |
| 34 | William Shakespeare | William Shakespeare |
| 35 | Mephistopheles | Mephistopheles |
| 36 | Wolfgang Amadeus Mozart | Wolfgang Amadeus Mozart |
| 37 | Zhuge Liang (Lord El-Melloi II) | Zhuge Liang Lord El-Melloi II |
| 40 | Hassan of the Cursed Arm | Hassan of the Cursed Arm |
| 47 | Heracles | Heracles |
| 48 | Lancelot | Lancelot |
| 49 | Lu Bu Fengxian | Lu Bu Fengxian |
| 50 | Spartacus | Spartacus |
| 52 | Vlad III | Vlad III |
| 59 | Jeanne d’Arc | Jeanne dArc |
| 62 | Tamamo-no-Mae | Tamamo-no-Mae |
| 65 | Francis Drake | Francis Drake |
| 71 | Diarmuid Ua Duibhne | Diarmuid Ua Duibhne |
| 74 | Nursery Rhyme | Nursery Rhyme |
| 75 | Jack the Ripper | Jack the Ripper |
| 76 | Mordred | Mordred |
| 82 | Frankenstein | Frankenstein |
| 85 | Karna | Karna |
| 94 | Astolfo | Astolfo |
| 103 | Thomas Edison | Thomas Edison |
| 105 | Billy the Kid | Billy the Kid |
| 106 | Jeanne d’Arc (Alter) | Jeanne dArc Alter |
| 107 | Angra Mainyu | Angra Mainyu |
| 108 | Iskandar | Iskandar |
| 109 | EMIYA (Assassin) | EMIYA Assassin |
| 110 | Hassan of the Hundred Personas | Hassan of the Hundred Personas |
| 111 | Irisviel (Dress of Heaven) | Irisviel Dress of Heaven |
| 112 | Shuten-Douji | Shuten-Douji |
| 113 | Xuanzang Sanzang | Xuanzang Sanzang |
| 115 | Sakata Kintoki (Rider) | Sakata Kintoki Rider |
| 116 | Ibaraki-Douji | Ibaraki-Douji |
| 117 | Fuuma Kotarou | Fuuma Kotarou |
| 118 | Ozymandias | Ozymandias |
| 119 | Artoria Pendragon (Lancer) | Artoria Pendragon Lancer |
| 120 | Nitocris | Nitocris |
| 123 | Gawain | Gawain |
| 150 | Merlin | Merlin |
| 164 | Passionlip | Passionlip |
| 166 | BB | BB |
| 192 | Circe | Circe |
| 199 | Semiramis | Semiramis |
| 203 | Avicebron | Avicebron |
| 206 | Achilles | Achilles |
| 207 | Chiron | Chiron |
| 226 | Xiang Yu | Xiang Yu |
| 229 | Qin Shi Huang | Qin Shi Huang |
| 230 | Yu Mei-ren | Yu Mei-ren |
| 231 | Red Hare | Red Hare |
| 235 | Li Shuwen (Assassin) | Li Shuwen Assassin |
| 238 | Kingprotea | Kingprotea |
| 239 | Kama | Kama |
| 302 | Senji Muramasa | Senji Muramasa |
| 303 | Taira-no-Kagekiyo | Taira-no-Kagekiyo |
| 305 | Amor (Caren) | Amor Caren |
| 309 | Morgan | Morgan |
| 310 | Barghest | Barghest |
| 311 | Baobhan Sith | Baobhan Sith |
| 312 | Mélusine | Melusine |
| 318 | Anastasia & Viy | Anastasia Viy |
| 320 | Leonardo da Vinci (Ruler) | Leonardo da Vinci Ruler |
| 361 | Ortlinde | Ortlinde |
| 365 | Huyan Zhuo | Huyan Zhuo |
| 370 | Nitocris (Alter) | Nitocris Alter |
| 373 | Kukulkan | Kukulkan |
| 375 | Takasugi Shinsaku | Takasugi Shinsaku |
| 376 | Larva/Tiamat | LarvaTiamat |
| 378 | Locusta | Locusta |
| 395 | Sugitani Zenjubou | Sugitani Zenjubou |
| 452 | Nemo/Noah | NemoNoah |
| 453 | Kawakami Gensai | Kawakami Gensai |

These also have art slots, and use a drawn symbol or the original servant's art until then: Melusine Albion, Persona, Sea Horror, Fuuma Ninja, Golem, Dragon Tooth Warrior, Soldier, Traum Soldier, Wyvern, Piglet, Valkyrie.

| Location | File name | Now showing |
| --- | --- | --- |
| Fuyuki | Fuyuki | Picture |
| Orleans | Orleans | Picture |
| Septem | Septem | Picture |
| Okeanos | Okeanos | Picture |
| London | London | Picture |
| E Pluribus Unum | E Pluribus Unum | Picture |
| Camelot | Camelot | Picture |
| Babylonia | Babylonia | Picture |
| Solomon | Solomon | Picture |
| Shinjuku | Shinjuku | Picture |
| Shimousa | Shimousa | Picture |
| Salem | Salem | Picture |
| SE.RA.PH | SERAPH | Picture |
| Anastasia | Anastasia | Picture |
| Götterdämmerung | Gotterdammerung | Picture |
| SIN | SIN | Picture |
| Yuga Kshetra | Yuga Kshetra | Picture |
| Atlantis | Atlantis | Picture |
| Olympus | Olympus | Picture |
| Avalon le Fae | Avalon le Fae | Picture |
| Nahui Mictlan | Nahui Mictlan | Picture |
| Id | Id | Picture |
| Archetype Inception | Archetype Inception | Picture |
| Ogawa Apartments | Ogawa Apartments | Picture |
| Honnouji | Honnouji | Picture |
| Kumano Hot Springs | Kumano Hot Springs | Picture |
| Csejte Castle | Csejte Castle | Picture |
| Traum | Traum | Picture |
| Yamatai | Yamatai | Picture |
| Lilim Harlot | Lilim Harlot | Picture |
| Las Vegas | Las Vegas | Picture |
| Imaginary Sea | Imaginary Sea | Picture |
| Agartha | Agartha | Picture |
| Chaldea | Chaldea | Picture |
| Tunguska Sanctuary | Tunguska Sanctuary | Picture |
| Luluhawa | Luluhawa | Picture |
| Paper Moon | Paper Moon | Picture |
| Trinity Metatronius | Trinity Metatronius | Picture |

Framing: how each picture sits in its frame lives in `src/frames.json`. It's set in the framing studio, a Claude artifact whose source is in `tools/framing-studio`. A servant's entry can also have `n`, the short name shown on small cards.

## Accounts

Players can make an account to keep their Parties on any device. This needs a Postgres database: add its connection string to the host as `DATABASE_URL`. Tables are created automatically. Without it, sign-in is hidden and Parties stay in the browser.

**Turn timer:** off by default. Set the `TURN_SECONDS` environment variable (for example `60`) to turn it on.
