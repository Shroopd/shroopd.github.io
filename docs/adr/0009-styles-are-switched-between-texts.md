---
status: accepted
---

# Styles are switched by an instruction between texts

A **style** (see `GLOSSARY.md`) is declared with `styledef name` and switched with `style name` or `style none`, written between texts like any other instruction. It stays in effect until the script changes it, across clears, scenes, jumps, matches, calls and returns, the way pace does. A fresh start or a go-to begins with no style. The page puts the class `style-<name>` on text revealed under it, and the look itself lives in `style.css`. To change style mid-line, split the text in two around the instruction: both halves stay on the same screen line.

## Considered options

- **Inline markup inside a text** (`[lorem {s1:ipsum} dolor]`). It's terser for a few words, but it was rejected because it brings tags back into texts, which ADR 0005 moved away from. It would also need new escapes, and the unit patterns of ADR 0008 would have to strip it to keep the pacing unchanged.
- **Range markup with end tags.** Rejected for the reason ADR 0005 gives: pairing is not a concept the engine uses, and a switch at one point matches how pace already works.
- **Colours written in the script** (`styledef s1 color=#0ff`). Rejected in favor of CSS, so a style can be more than a colour. The name is still declared in the script so the loader can catch a misspelt one, which a bare CSS class could not.

## Consequences

- A style left on by mistake carries into whatever follows, such as the next scene. There is no load warning for this: the debug panel shows the style in effect.
- One style at a time. A combination (a colour and italics, say) is a style of its own in CSS.
- `none` is a reserved word.
- Prompts never take a style.
