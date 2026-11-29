# Blog on the public site and admin editing

Status: implemented and tested locally; **not deployed, migration not applied to any hosted database, admin screens not exercised with a real login** (the sandbox has no Supabase project).

## Where the blog appears on the public site

- Header menu: `Blog` (already present).
- Homepage: a "Practical help before you call" section with three guides, before the FAQ. Picks are the newest, one per category, homeowner topics before commercial ones when dates tie (`homepageGuides`, `src/content/resources/store.ts`). A newly published article appears there automatically. The section renders nothing when no article is published.
- Service category and service pages: a "Read before you book" block listing the guides whose related services include that page (`guidesForService`). Pages with no related guide show nothing.
- Footer: a "Resources" group linking to `/blog`.
- Sitemap, article pages, category pages and the legacy `/resources/*` redirects read the same store.

## How content is stored

The 13 published articles (and 4 empty planned drafts) stay in the codebase as **built-in articles**. An admin can edit them or add new ones; admin content lives in `public.blog_posts` (`supabase/migrations/20261129100000_blog_posts.sql`).

- A row whose slug matches a built-in article **replaces** it on the site. Deleting that row ("Restore built-in version") brings the built-in text back.
- A row with a new slug is a **custom** article.
- `src/content/resources/store.ts` merges both. If the database is missing, unconfigured or slow (4 s limit), the site shows the built-in articles only and the blog never goes down.
- Every row is validated with the same publication rules the build applies to built-in articles (`validateResources`) before it is served. A row that fails is hidden, the built-in version (if any) stays live, the admin list shows why, and only its slug is logged.
- Writes go only through two `SECURITY DEFINER` functions (`admin_save_blog_post`, `admin_delete_blog_post`) that re-check the acting user is an active admin. The service role can read the table but not write to it directly; `anon` and `authenticated` have no access; RLS is on.

## Admin screens

`/admin/blog` (list), `/admin/blog/new`, `/admin/blog/<slug>`; ADMIN and SUPER_ADMIN can use them, like Requests and Campaign Links. Each save action calls `requireAdmin()` itself.

Editable: title, summary, category, status (draft or published), publication date (a future date schedules the article), search title and description with length hints, main and other keywords, search tags, featured image (from the approved library) with alt text and caption, related services and articles, and the article text.

The text uses a small Markdown-like format (`src/features/blog/markdown.ts`): `##`/`###` headings, paragraphs, bullet and numbered lists with one nested level, quotes, tables, library images and `**bold**`, `*italic*`, `++underline++`, `[link](/path)`. All 13 published articles convert to this format and back without loss (tested). Reading time, the updated date, the canonical address, the image size and the author are set by the server, never taken from the browser.

Safety rules enforced on the server at save time:

- Text is stored as data, never as HTML. Links may only point at Apex pages, the call link, or the approved sources list (`src/content/resources/sources.ts`); anything else is rejected with the publication-rules message.
- A published article needs title, summary, date, search title (10+ characters), search description (50+), main keyword, a library image with alt text and real body text. A draft only needs a title and category.
- The address (slug) is fixed after creation. `category` and `new` are reserved.
- Saving revalidates `/blog`, the article, its old and new category pages, the homepage, the sitemap and the service pages immediately; without a save, public pages refresh every 5 minutes at most.

## Known limits

- **Images:** only images already in the library can be chosen (the 10 files under `public/resources/client-articles/` plus the brand mark). Uploading new photos is not implemented; a developer adds the file and it appears in the list once an article uses it. Uploads need a storage bucket and an image host allowance and are a separate task.
- **Not editable in the form:** FAQs (preserved as they are) and article author. An article that contains a callout, call-to-action, merged table cells or deeper list nesting has its text kept read-only so nothing is lost; none of the 13 current articles does.
- **No preview and no revision history.** Use Draft, check on a staging deployment, then publish. A built-in article can always be restored to its original; a custom article cannot be undone once deleted.
- **Concurrent editors:** last save wins; there is no edit-conflict detection.
- **Blog titles** of the 13 client articles remain 66 to 73 characters in seven cases; shorten them in the editor once the owner approves the wording.

## Rollout

1. Apply `20261129100000_blog_posts.sql` to the target database. It is additive. Deploying the code first is safe: the site shows the built-in articles and `/admin/blog` says editing is unavailable until the table exists.
2. Deploy. Open `/admin/blog` as an admin; the list should show 17 built-in rows.
3. Staging acceptance (not done yet): edit one built-in article and see it change on `/blog/<slug>` at once; restore it; create a draft (404 publicly), publish it (appears in `/blog`, the sitemap and the homepage if newest) and schedule one for a future date; confirm a malformed link or an invalid date is rejected with a readable message; confirm a user who is not an admin cannot reach `/admin/blog` and cannot call the RPCs with the anon key.
