import fs from 'node:fs';
const p = 'test/chain.test.js';
let s = fs.readFileSync(p, 'utf8');
const eol = s.includes('\r\n') ? '\r\n' : '\n';
const add = String.raw`
// --- Entrances across call and proc labels ---

// room_a calls proc_a; inside it p1 goes to proc_b, whose entrance opens p3.
const procChain = (body) =>
  'ratedef c /./s mate=1000000000 scene room_a\ncall proc_a\nstop\n' +
  'proc proc_a\nprompt p1 [item_1] proc_b chain=p3\nstop\n' +
  'proc proc_b\n' + body + 'prompt p3 [item_3] room_a\nstop\n';

test('a chained prompt opening in a proc label entrance loads', () => {
  assertLoads(procChain(''));
});

test('a chained prompt opening only after a call in a proc destination is a load error naming the entrance', () => {
  assertErrors(procChain('call proc_c\n') + 'proc proc_c\nreturn\n', [[5, /"p3" does not open in the entrance of proc_b/]]);
});

test('a chained prompt opening only after a call in a scene destination is a load error naming the entrance', () => {
  assertErrors(withBody('call proc_a\n', 'proc proc_a\nreturn\n'), [[2, /"p3" does not open in the entrance of room_b/]]);
});

test('a hand-over into a proc label gives the named prompt the matched prompt\'s place', () => {
  const game = play(procChain(''));
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  assert.equal(game.view().scene, 'proc_b');
  assert.deepEqual(game.view().justClosed, []);
  assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
});

test('a pasted match goes to a proc label fallback, keeping the call, and the prompt opening in its entrance takes the place', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a\ncall proc_a\nstop\n' +
      'proc proc_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1 lorem] room_b radius=1 fallback=proc_c closeothers=false chain=p3\nstop\n' +
      'scene room_b\nstop\nproc proc_c\nprompt p3 [item_3] room_a\nstop\n',
  );
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1 lorem');
  assert.equal(game.view().scene, 'proc_c');
  assert.deepEqual(game.view().pendingCalls.map((c) => c.proc), ['proc_a']);
  assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
});

test('a fallback proc label with no call pending is a load error', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b radius=1 fallback=proc_a\nstop\nscene room_b\nstop\nproc proc_a\nreturn\n',
    [[2, /no call pending/i]],
  );
});
`;
s = s.replace(/\s*$/, '') + eol + add.replace(/\n/g, eol);
fs.writeFileSync(p, s);
