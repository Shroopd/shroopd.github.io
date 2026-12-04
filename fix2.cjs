const fs=require('fs');
let t=fs.readFileSync('engine/tags.js','utf8');
t=t.replace("  jump(args) {", "  clear(args) {\n    noMore(args);\n    return { kind: 'clear' };\n  },\n\n  jump(args) {");
fs.writeFileSync('engine/tags.js',t);
let g=fs.readFileSync('engine/game.js','utf8');
g=g.replace("        case 'wait':", "        case 'clear':\n          this.#prose = '';\n          this.#pc++;\n          break;\n        case 'wait':");
g=g.replace("      prose: this.#prose,\n", "      prose: this.#prose,\n      paragraphs: paragraphsOf(this.#prose),\n");
g+=`
// Splits revealed prose into paragraphs: runs of non-blank lines, with line
// breaks kept as "\n". Blank lines (empty or whitespace only) separate them.
function paragraphsOf(prose) {
  const paragraphs = [];
  let lines = [];
  for (const line of prose.split('\n')) {
    if (line.trim() === '') {
      if (lines.length > 0) paragraphs.push(lines.join('\n'));
      lines = [];
    } else {
      lines.push(line);
    }
  }
  if (lines.length > 0) paragraphs.push(lines.join('\n'));
  return paragraphs;
}
`;
fs.writeFileSync('engine/game.js',g);
