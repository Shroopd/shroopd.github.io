# Spec: Styles

Status: ready-for-agent

## Problem Statement

All transcript text looks the same. The author needs stretches of it to look distinct, for example one character's dialogue in its own colour.

## Solution

The author declares **styles** (see **Style** in `GLOSSARY.md`, and ADR 0009) and switches between them with an instruction between texts:

```
styledef s1
[lorem ] style s1 [ipsum] style none [ dolor]
```

The page puts the class `style-s1` on text revealed under `s1`. The author writes the look in `style.css` (`.style-s1 { … }`).

## User Stories

1. As the author, I want to declare a style by name, so that a misspelt name is a load error rather than silently plain text.
2. As the author, I want a style to stay in effect until I change it, as pace does, so that a long speech needs one switch.
3. As the author, I want to switch style mid-line by splitting a text around the instruction, with both halves on one screen line.
4. As the author, I want styles to leave the pacing exactly as it was, so that colouring a line never changes its timing.
5. As the author, I want to define each style's look in CSS, so that it can be more than a colour.
6. As the author, I want the debug panel to show the style in effect, so that I can find one I left on by mistake.

## Decisions

- One style at a time. `style none` returns to plain text. A new style replaces the old one, with no stacking.
- The style stays in effect through clears, scenes, jumps, matches, calls and returns. A return doesn't restore anything. A fresh start, a go-to and a restart begin with none.
- `styledef` is read at load time wherever it sits, like `ratedef`, and takes no settings.
- Load errors: switching to an undeclared name, declaring a name twice, and `none` used as any name (it is reserved). Warning: a declared style the script never switches to.
- Prompts never take a style.
- A style switch takes no time, makes no gap, and doesn't end an entrance. The unit patterns see the same text as without it.
- There is no warning for a style left on across a jump: the debug panel readout covers that.

## Out of scope

- Styling prompts.
- Colours written in the script.
- Nesting or combining styles.
