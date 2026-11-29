# Archived pre-launch artifacts

On November 29, 2026 historical audit reports, planning notes and test-run evidence were removed from the working tree to keep the repository focused on the shipped site. **Nothing was destroyed:** the complete previous state is preserved in git.

- Tag: `archive-pre-launch-2026-11-29`, pointing at commit `02efe04`, which is part of the history of `staging`, so it can never be lost by deleting a branch. Restore any file with, for example, `git show archive-pre-launch-2026-11-29:ON_PAGE_SEO_AUDIT.md`, or inspect it with `git checkout archive-pre-launch-2026-11-29 -- <path>`. (It was a branch of the same name until the repository was reduced to `main` and `staging` on November 29, 2026.)

## What was archived

| Path | Contents |
|---|---|
| `apex-audit/` | 17 November crawl, Lighthouse and content audit |
| Repository root: `ON_PAGE_SEO_AUDIT.md`, `ON_PAGE_SEO_ISSUES.csv`, `PAGE_SEO_MATRIX.csv`, `SEO_RECOMMENDATIONS.md` | 13 November on-page SEO audit and tracker |
| Repository root: `DESIGN_AUDIT.md`, `DESIGN_IMPROVEMENT_PLAN.md`, `COMPONENT_REDESIGN_MAP.md`, `UI_UX_AUDIT.md`, `VISUAL_QA_REPORT.md`, `VISUAL_QA_ISSUES.csv`, `INTERACTION_TEST_REPORT.md`, `SCREENSHOT_INDEX.md` | Design and visual QA reports |
| Repository root: `3D_ANIMATION_PLAN.md`, `IMPLEMENTATION_PROGRESS.md`, `APEX_HOME_SERVICES_USER_MANUAL.md` | Early plans, progress log and manual |
| `output/article-1/`, `output/blog-qa/`, `output/playwright/` | Blog QA evidence and browser captures |
| `docs/qa/2026-11-16/`, `docs/qa/2026-11-17/` | Dated QA evidence |

## What was deliberately kept

`output/blog-source/` and `output/blog-assets/` (inputs and outputs of `scripts/extract-client-articles.ps1` and `scripts/prepare-blog-images.cjs`), `real images/` (used by `src/content/media.ts`), `QUO_INTEGRATION_PLAN.md` (linked from `docs/QUO_CALL_TRACKING.md`), `docs/remediation/`, `docs/audits/` and every other document under `docs/`. The untracked, git-ignored `qa-runs/` and `docs/qa/current/` folders were not touched.

Several kept documents still cite archived paths as evidence locations (for example `docs/BLOG_IMPLEMENTATION_REPORT.md`, `docs/SEO_MEASUREMENT.md`, `docs/audits/`). Those links point to files that now live only in the archive tag; they are records of where evidence was at the time, not instructions.
