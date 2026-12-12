---
name: edit-content
description: Edit Rocatrips website content (pages and their sub pages — Tenerife guide, legal, newsletter — experiences, climbing trips, areas, guides, photos, site facts, UI strings) from the editor. Commits after every prompt that changes files, and every few commits asks whether to deploy by pushing to main. Use whenever the user asks to change text, add or replace photos, add a page, fix copy, translations or SEO fields on the site.
---

# Edit content

The user edits the site by talking to you in the editor. Each prompt is one small, self-contained change, committed on its own. Deploying is a push to `main` (GitHub Actions builds, tests and deploys to Cloudflare).

## Where content lives

- `src/content/{pages,experiences,areas,guides,trips}/{en,es,de,fr}/**/*.md`: one Markdown file per page, **including sub pages in subfolders**. `path` is the URL, `translationKey` links translations, `title` ~60 chars, `description` ≤170 chars, `faq` for Q&A, `draft: true` hides from the build. Not every collection has all four languages (trips: en/es/fr).
  - Top-level pages and hubs: `pages/<lang>/*.md` (home, about, contact, faq, gallery, reviews, book, climbing-areas, climbing-trips, climbing-guides…)
  - Climbing guides hub (`/climbing-guides/`): `pages/<lang>/climbing-guides.md` (es `guias-de-escalada.md`, fr `guides-escalade.md`)
  - Tenerife guide: hub `pages/<lang>/plan-your-trip.md` (es `planifica-tu-viaje.md`, fr `preparer-votre-voyage.md`), sub pages (`/climbing-guides/tenerife/…`) in `pages/<lang>/plan/*.md`
  - Other places' guides (`/climbing-guides/<place>/…`, e.g. Taghia): `pages/<lang>/climbing-guides/<place>/` (hub `index.md` with `template: destination-hub` and `destination: <place>`, sub pages beside it). Pages under a hub's path belong to that place automatically: the trip banners, sign-up form, sticky bar and popup come from the code (`src/components/GuideTripBanner.astro`), not from the Markdown. Places and the trip each one sells: `src/lib/destinations.ts`.
  - Legal sub pages: `pages/<lang>/legal/*.md`
  - Newsletter sub pages: `pages/<lang>/newsletter/*.md`
  - Climbing trips (`/climbing-trips/<trip>/`): `trips/<lang>/*.md`
  - Experiences, crag guides (areas) and long-form guides: their own collections.

## Finding the file for a page

The user usually names a page by its URL, title or menu label, not by file. Folder names don't always match URLs (e.g. `plan/` is served at `/climbing-guides/tenerife/`), so find the file by its `path`:

```bash
grep -rln "^path: /climbing-guides/tenerife/what-to-bring/$" src/content   # by URL
grep -rln "navLabel:.*Taghia\|^h1:.*Taghia" src/content           # by label or heading
```

When the user asks for a change "on all X pages" or "and the sub pages", apply it to every matching file under that section (e.g. all `plan/*.md`, all `trips/*.md`), and list the files you changed. When a change is to shared text that appears on many pages (menu labels, buttons, banners), it's usually in `src/i18n.ts` or a component in `src/components/`, not in each Markdown file. Check there before editing pages one by one.
- `src/assets/photos/`: photos. Record the photographer/source in `src/assets/photos/CREDITS.md`.
- `src/site.config.ts`: business facts (contact, location, Kinecall URL).
- `src/i18n.ts`: UI strings and navigation.
- Never hand-edit `llms.txt`, `llms-full.txt` or the `index.md` twins: they are generated.

When a change touches a page that has translations (same `translationKey`), mention it and offer to update the other languages too. Don't silently translate.

## Each prompt: edit, check, commit

1. Make the change the user asked for. Keep it to what was asked.
2. Quick check: `npm run build` (fast enough to run every time). If it fails, fix it before committing. If you can't, tell the user and don't commit.
3. Commit only the files you changed in this prompt (`git add <paths>`, never `git add -A`, so stray work isn't swept in):
   - Subject: imperative, ≤72 chars, describes the content change in plain words ("Rewrite beginners intro", "Add Arico gorge photo to gallery").
   - End with the attribution line from the current system reminder, if any.
4. Reply in one or two lines: what changed and the commit's short hash.

If the prompt only asks a question or changes nothing, don't commit.

## Every so often: ask to deploy

Count commits not yet on `origin/main`:

```bash
git fetch -q origin main && git rev-list --count origin/main..HEAD
```

Ask the user whether to deploy (use AskUserQuestion: "Deploy now" / "Not yet") when either:
- there are **3 or more** undeployed commits, or
- the user says they're done, or the change is something they'd want live soon (a price, a date, contact info, a fix to something broken).

After a "Not yet", don't ask again until 3 more commits have piled up. When asking, list the undeployed commit subjects (`git log --oneline origin/main..HEAD`) so they know what goes live.

Never push without an explicit "yes" in this conversation for this deploy. A previous yes doesn't cover the next one.

## Deploying (push to main)

1. Working tree must be clean of your changes. If there are uncommitted changes you didn't make, leave them alone and mention them.
2. Run the full check: `npm run verify` (type-check, build, tests). If it fails, fix and commit, or stop and report. CI runs the same checks and won't deploy on failure.
3. Push:
   - On `main`: `git pull --rebase origin main && git push origin main`.
   - On another branch: `git push origin HEAD:main` if it fast-forwards (`git merge-base --is-ancestor origin/main HEAD`). If it doesn't, `git rebase origin/main`, re-run `npm run verify`, then push. Stop and ask if the rebase conflicts.
4. Tell the user it's pushed and that the deploy runs in GitHub Actions. Offer to watch it: `gh run watch $(gh run list --branch main --limit 1 --json databaseId -q '.[0].databaseId')`. Site: https://rocatrips.com
