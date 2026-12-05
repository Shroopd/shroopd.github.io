// Generates placeholder scripts of a given shape and size, loads once, prints load time.
// Run: node .repro/flow-hang-generator.js <shape> <n>   (use `timeout 10`)
// Shapes: chain, ring, keepopen (closeothers=false prompts, cycles), keepsnap, cond, timed
import { load } from '../game/engine/engine.js';

const [shape = 'chain', nArg = '10'] = process.argv.slice(2);
const n = Number(nArg);
const out = [];
const sc = (i) => `s${i % n}`;
for (let i = 0; i < n; i++) {
  out.push(`{scene ${sc(i)}}`);
  out.push(`lorem ipsum {dt 0}`);
  switch (shape) {
    case 'chain':
      out.push(`{prompt p${i} "item ${i}" -> ${sc(i + 1)}}`, `{wait}`);
      break;
    case 'ring':
      out.push(`{prompt p${i} "item ${i}" -> ${sc(i + 1)}}`, `{prompt q${i} "other ${i}" -> ${sc(i + 2)}}`, `{wait}`);
      break;
    case 'keepopen':
      out.push(`{prompt k${i} "keep ${i}" -> ${sc(i + 1)} closeothers=false}`,
        `{prompt m${i} "more ${i}" -> ${sc(i + 3)} closeothers=false}`, `{wait}`);
      break;
    case 'keepsnap':
      out.push(`{prompt k${i} "keep ${i}" -> ${sc(i + 1)} closeothers=false snap=close}`,
        `{prompt m${i} "more ${i}" -> ${sc(i + 2)} closeothers=false clear=false}`,
        `lorem {dt 0}`, `{close k${i}}`, `{wait}`);
      break;
    case 'cond':
      out.push(`{set f${i}}`, `{jump ${sc(i + 1)} if f${i}}`, `{jump ${sc(i + 2)} if not f${i}}`);
      break;
    case 'timed':
      out.push(`{prompt k${i} "keep ${i}" -> ${sc(i + 1)} closeothers=false}`, `{wait 1}`, `lorem {dt 0}`, `{jump ${sc(i + 1)} if f0}`, `{wait}`);
      break;
    case 'sameid':
      out.push(`{prompt p "a ${i}" -> ${sc(i + 1)} closeothers=false}`, `{prompt p "b ${i}" -> ${sc(i + 2)} if f0 closeothers=false}`, `{wait}`);
      break;
  }
}
out.push(`{scene end_}`, `{end}`, `{set f0}`);
const t = performance.now();
const r = load(out.join('\n'));
console.log(shape, n, `${(performance.now() - t).toFixed(0)} ms`, `errors=${r.errors.length}`, r.errors[0]?.message ?? '');
