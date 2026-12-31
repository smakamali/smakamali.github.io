# aminkamali.com

A one-page site built with [Astro](https://astro.build). Every list on the page comes from one file in `src/content/`.

## Change something

Edit the file on GitHub and commit to `main`. The site is checked and published by itself within a few minutes. If a check fails, the old version stays online and GitHub sends you an email.

| To change | Edit |
|---|---|
| Name, introduction, current role, profile links, CV link | `profile.json` |
| Publications | `publications.json` |
| Patents | `patents.json`, with the PDF in `public/wp-content/uploads/<year>/<month>/` |
| Roles | `experience.json`; use `"end": null` for a current role. Roles with the same `company` share a timeline row; set `"row"` to put a role on a row with another name |
| Score cards | `stats.json`: change `publications`, `citations`, `hIndex` and `asOf` by hand from Google Scholar. The rest counts itself: projects from GitHub each day, patents from `patents.json`, years from `experience.json` (roles with `"academic": true` don't count) |
| Degrees | `education.json`; `start` and `end` place it on the timeline, such as `"2013-04"` |
| Projects | `projects.json`; `"wide": true` makes a half-width card |
| Papers shown only on the career timeline | `older-papers.json` |
| Vector and graph retrieval figure | `src/lib/rag.ts`: the example questions, passages and links, and the results from the paper |

Copy an existing entry, change its values and give it a new `id`. The `id` is also the entry's address, such as `aminkamali.com/#kamali2025robust`. Write `**bold**` for bold text in introductions, descriptions, lists and abstracts. Write your name in author lists as `Kamali, A.` or `Kamali, Amin`, so that it shows in bold. The order of projects and degrees is the order in the file; everything else is sorted by date.

A new paper or patent works without a diagram. To give it one, add an SVG under its `id` in `src/components/thumbs.json`.

Blog posts are read from Medium once a day into `posts.json`. If Medium does not answer, the saved posts stay.

## Run it on your computer

You need Node 22.18 or newer.

```sh
npm install
npm run dev      # preview at http://localhost:4321
npm test         # unit tests
npm run build && npx playwright install chromium && npm run e2e   # browser and accessibility tests
```

`node scripts/make-images.mjs` redraws the image shown when the site is shared, after a change to the photo, name or theme line.

## Good to know

- The email address must not appear in any file as plain text. `src/scripts/site.ts` adds it to the Email buttons when someone uses them, and a test checks this.
- The addresses of the old WordPress pages and patent PDFs still work. The forwarding list is in `astro.config.mjs`.
