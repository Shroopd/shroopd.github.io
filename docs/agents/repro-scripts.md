# Reproduction and QA scripts

Any script you write to reproduce a bug, time something, or check the page goes in `.repro/` at the repo root. Git ignores that folder, so nothing there is committed by accident, but the files outlive your session.

- **Name it for what it shows**: `.repro/flow-hang-200-scenes.js`, not `.repro/test2.js`.
- **Name it in your report.** List every script you saved, with one line on what it shows and how to run it. A finding whose script is gone can't be checked.
- **Save before you investigate further.** Write the script to a file as soon as it shows something, not at the end.
- **If the finding becomes a ticket**, quote the script in the ticket, or commit it beside the ticket in `.scratch/`, so it survives a cleanup of `.repro/`.
- **Placeholder content only**: scene names like "Scene A", text like "lorem ipsum" (see the authorship rule in `CLAUDE.md`).
- **Write script files with your file tools, not through shell strings**: braces in script syntax get expanded by the shell.
