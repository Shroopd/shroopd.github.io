const fs=require('fs');
let s=fs.readFileSync('engine/parse.js','utf8');
const NL=String.fromCharCode(10), BS=String.fromCharCode(92), Q=String.fromCharCode(39);
s=s.split(Q+NL+Q).join(Q+BS+'n'+Q);
s=s.split('==='+' '+Q+BS+Q).join('==='+' '+Q+BS+BS+Q);
fs.writeFileSync('engine/parse.js',s);
