const fs=require('fs');
let s=fs.readFileSync('test/layout.test.js','utf8');
const BS=String.fromCharCode(92);
s=s.replace("run('A "+BS+"{b"+BS+"} c.{dt 0}{end}')", "run(String.raw`A "+BS+"{b"+BS+"} c.{dt 0}{end}`)");
s=s.replace("play('"+BS+"{"+BS+"}ab{dt 0.4}{end}')", "play(String.raw`"+BS+"{"+BS+"}ab{dt 0.4}{end}`)");
s=s.replace("run('{passage a}"+BS+"{{passage b}"+BS+"n{dt 0}{end}')", "run(String.raw`{passage a}"+BS+"{{passage b}\n{dt 0}{end}`)");
fs.writeFileSync('test/layout.test.js',s);
