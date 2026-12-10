# partners repo: Coach Companion rules

## Source of truth for Coach Companion wording
Google Sheet **Coach Companion** (`1dgacVOyNH9Eg5-Wlqs6sZ2_iBcPOe2DRzC84X4b3FY0`), tab **Refined v1 (draft)**, **columns B-E only**, plus Heath's **Dec 8 2026 decisions** listed in the `plu-salesops` repo's CLAUDE.md (that file is the canonical copy of the decisions; the SALES OPS post and this page must use the same words). Column F, notes and EXTRA LINES on the tab are out of date. Never edit the sheet. Card labels = column B.

## Pages
`chandler-north-coach-notes/`, `santan-village-coach-notes/` and `pecans-coach-notes-test/` (demo: built-in DEMO roster, no endpoints) are the Coach Companion pages. Per-studio values (endpoints, tokens, waiver/agreement, schedule, coaches) are the config block at the top of each page; wording and logic must be identical across studios. New studios start from the shared page source, not a hand copy.

## Rules
- Merging to main publishes to GitHub Pages (partners.pluultra.com) = live for studio teams. Merge only with Heath's explicit OK; work on a branch.
- Do not create PRs unless asked.
- Home Screen tile (Heath, standing rule Dec 10 2026): each studio page links its OWN `apple-touch-icon.png` (relative, same folder, 180x180) made from that studio's studio-name square logo in Heath's Drive folder "Square Logos (Light + Dark)" ("<Studio> - Light.png"). Never reuse another studio's file or the generic F45 logo. Build it with `scripts/make-tile.ps1` in the plu-salesops repo, which also records the file hash in that repo's `studios.json`; `npm run check` there fails if a page has no tile or the wrong one.
- Screenshot-check every changed card (Playwright; `_review/shots.js`).
