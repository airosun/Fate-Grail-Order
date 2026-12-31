// Prints the art file list for the README: node tools/readme-art.js
'use strict';
const D = require('../src/cards'), a = D.art(), plain = s => s.replace(/’/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
console.log(`| No. | Servant | File name |\n| --- | --- | --- |\n${D.CARDS.slice().sort((x, y) => x.no - y.no).map(c => `| ${c.no} | ${c.name} | ${plain(c.name)} |`).join('\n')}

These also have art slots, and use a drawn symbol or the original servant's art until then: ${[...D.FORMS, ...D.TOKENS].map(c => plain(c.name)).join(', ')}.

| Location | File name | Now showing |\n| --- | --- | --- |\n${D.STAGES.map(s => `| ${s.name} | ${plain(s.name)} | ${a.stages[s.id].scene ? 'Picture' : a.stages[s.id].emblem ? 'Emblem' : 'Drawn symbol'} |`).join('\n')}`);
