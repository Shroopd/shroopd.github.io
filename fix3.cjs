const fs=require('fs');
let g=fs.readFileSync('engine/game.js','utf8');
const NL=String.fromCharCode(10), BS=String.fromCharCode(92), Q=String.fromCharCode(39);
g=g.split(Q+NL+Q).join(Q+BS+'n'+Q);
g=g.split('as '+Q+NL+'.').join('as '+Q+BS+'n.');
fs.writeFileSync('engine/game.js',g);
