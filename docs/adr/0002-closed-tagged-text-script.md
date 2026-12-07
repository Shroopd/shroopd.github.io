# The story is a custom tagged text script, kept closed and declarative

The author writes the story as mostly plain prose with tags in curly braces placed inline, because timing and prompt availability are tied to positions inside the prose, and inline tags express that directly. A JSON or JS data file was rejected because the author would be writing large amounts of prose inside quoted strings and counting positions by hand.

To keep the format from turning into a second programming language (inner-platform effect) or a minimal, general one that is painful to use (Turing tarpit), the tag set is closed. Each tag is one engine behaviour. Flags are the only state, and a condition is a single flag or its negation, with no way to combine conditions. When a scene needs something the tags can't express, the fix is a new specific tag implemented in the engine, never expressions, variables, or tags built from other tags.

_Partly superseded by ADR 0005: the closed instruction set, flags as the only state and single-flag conditions stand, but the script is no longer prose with inline tags._
