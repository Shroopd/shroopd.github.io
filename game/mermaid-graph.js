// Page layer, DOM-free: turns the engine's scene graph (game.graph()) into
// Mermaid flowchart text for the scene graph dialog. It only writes text;
// the page hands that text to the vendored Mermaid copy to draw.

// Returns { text, nodes }: the flowchart text, and for each box its Mermaid
// id and the scene it stands for (null for the start box, the top of the
// script). Boxes get generated ids, never scene names, so a scene name that
// is a Mermaid keyword cannot break the graph.
//
// Endings are drawn as rounded (stadium) boxes. Fall-through edges are plain arrows, prompt edges are labelled with the
// prompt text, fallbacks are dashed (with their prompt's text), and jumps are
// thick, labelled with their condition when they have one. A proc's box has
// the class `proc`, and a call is a dashed arrow labelled with its condition,
// as a jump is.
export function mermaidGraph(graph, startLabel) {
  const nodes = graph.nodes.map((node, i) => ({ id: `n${i}`, scene: node.scene }));
  const idOf = new Map(nodes.map((n) => [n.scene, n.id]));
  const lines = ['flowchart TD'];
  graph.nodes.forEach((node, i) => {
    const label = `"${escape(node.scene === null ? startLabel : node.title)}"`;
    lines.push(node.ending ? `${nodes[i].id}([${label}])` : `${nodes[i].id}[${label}]`);
  });
  // A proc box gets the class `proc`, which the page's CSS can restyle.
  graph.nodes.forEach((node, i) => {
    if (node.proc) lines.push(`class ${nodes[i].id} proc`);
  });
  for (const edge of graph.edges) {
    const from = idOf.get(edge.from);
    const to = idOf.get(edge.to);
    switch (edge.kind) {
      case 'next':
        lines.push(`${from} --> ${to}`);
        break;
      case 'prompt':
        lines.push(`${from} -->|"${escape(edge.text)}"| ${to}`);
        break;
      case 'fallback':
        lines.push(`${from} -.->|"${escape(edge.text)}"| ${to}`);
        break;
      case 'call':
        if (edge.condition) {
          const { flag, negated } = edge.condition;
          lines.push(`${from} -.->|"${escape(`if ${negated ? 'not ' : ''}${flag}`)}"| ${to}`);
        } else {
          lines.push(`${from} -.-> ${to}`);
        }
        break;
      case 'jump':
        if (edge.condition) {
          const { flag, negated } = edge.condition;
          lines.push(`${from} ==>|"${escape(`if ${negated ? 'not ' : ''}${flag}`)}"| ${to}`);
        } else {
          lines.push(`${from} ==> ${to}`);
        }
        break;
    }
  }
  return { text: lines.join('\n'), nodes };
}

// Writes every character but letters, digits, underscores and spaces as a
// Mermaid entity code (#34; for a double quote), so no text can end a label,
// start syntax or be read as HTML or Markdown.
function escape(text) {
  return [...text].map((ch) => (/[A-Za-z0-9_ ]/.test(ch) ? ch : `#${ch.codePointAt(0)};`)).join('');
}
