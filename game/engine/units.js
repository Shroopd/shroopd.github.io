// Declared units (ADR 0008): where each unit's pattern hits the text stream,
// and so where its gaps can fall. Internal to the engine.

import { codePointWidth } from './text.js';

// Finds each unit's hits over the stream's characters and records, for each
// offset (the point just before the character at that offset), which units ask
// for a gap there and on which side: 'rate' (a run starts), 'mate' (a hit
// meets the next one of its run) or 'late' (a run ends). A zero-width hit
// records both a run start and a run end at its offset and never meets.
//
// `units` is the list of declarations ({ suffix, source, flags }, flags with g
// already). Returns { points, hits }: points maps an offset to a list of
// { unit, side }, and hits maps a suffix to its number of hits.
export function findGapPoints(chars, units) {
  const text = chars.join('');
  // The regex counts UTF-16 units; the stream counts code points.
  const toPoint = [];
  let point = 0;
  for (let i = 0; i < text.length; point++) {
    const width = codePointWidth(text, i);
    for (let k = 0; k < width; k++) toPoint[i + k] = point;
    i += width;
  }
  toPoint[text.length] = point;

  const points = new Map();
  const hits = new Map();
  const add = (offset, unit, side) => {
    if (offset >= chars.length) return; // no character follows: no gap to make
    if (!points.has(offset)) points.set(offset, []);
    points.get(offset).push({ unit, side });
  };

  for (const { suffix, source, flags } of units) {
    const re = new RegExp(source, flags);
    let count = 0;
    let open = null; // where the run in progress ends, if its last hit has width
    for (let m; (m = re.exec(text)); ) {
      count++;
      const start = toPoint[m.index];
      if (m[0] === '') {
        re.lastIndex += codePointWidth(text, re.lastIndex); // step a whole code point
        if (open !== null) add(open, suffix, 'late');
        open = null;
        add(start, suffix, 'rate');
        add(start, suffix, 'late');
        continue;
      }
      if (open === start) {
        add(start, suffix, 'mate');
      } else {
        if (open !== null) add(open, suffix, 'late');
        add(start, suffix, 'rate');
      }
      open = toPoint[m.index + m[0].length];
    }
    if (open !== null) add(open, suffix, 'late');
    hits.set(suffix, count);
  }
  return { points, hits };
}
