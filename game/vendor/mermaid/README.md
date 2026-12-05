# Mermaid (vendored)

A fixed copy of Mermaid, used only by the page to draw the scene select graph. The engine never imports it. See `docs/adr/0004-no-build-step-vendored-page-only-libraries.md`.

- Version: 12.4.1
- Source: `package/dist/mermaid.min.js` and `package/LICENSE` from https://registry.npmjs.org/mermaid/-/mermaid-12.4.1.tgz
- Tarball integrity: `sha512-8uCLCSeow+N6CrNzAB54lbNFipC1DOPXZeOTeSlfvJaNUohg0A9eebmJNxs4Ik/OyEDqmF2thvyCzkwkmNnTtg==`
- License: MIT, in `LICENSE` beside this file.

The files are as downloaded, unchanged. To upgrade, replace both files from a newer release's tarball and update this note.

The file holds non-ASCII characters, so it must be read as UTF-8: `index.html` declares `<meta charset="utf-8">`, which the script inherits.
