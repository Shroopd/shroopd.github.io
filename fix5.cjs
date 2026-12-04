const fs=require('fs');
let m=fs.readFileSync('main.js','utf8');
m=m.replace("let drawnPrompts = '';","let drawnProse = '';\nlet drawnPrompts = '';");
m=m.replace("  if (proseEl.textContent !== view.prose) proseEl.textContent = view.prose;\n",
"  if (view.prose !== drawnProse) {\n    drawnProse = view.prose;\n    proseEl.replaceChildren(\n      ...view.paragraphs.map((text) => {\n        const p = document.createElement('p');\n        p.className = 'paragraph';\n        p.textContent = text;\n        return p;\n      }),\n    );\n  }\n");
fs.writeFileSync('main.js',m);
let c=fs.readFileSync('style.css','utf8');
c=c.replace(".prose {\n  white-space: pre-wrap;\n}",".paragraph {\n  white-space: pre-wrap;\n}");
fs.writeFileSync('style.css',c);
