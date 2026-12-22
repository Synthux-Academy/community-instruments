# Synthux Community Projects

A directory of projects for Synthux platforms (Spotykach, Simple Touch, Audrey) by independent makers and Synthux Residency artists, hosted on GitHub or Codeberg. Each project is one JSON file in [`projects/`](projects/). CI validates entries on every pull request, and a static page is published to GitHub Pages on every merge to `main`.

Listing is not endorsement. Maintainers check each entry and Synthux selects the Residency projects, but Synthux does not test or audit listed firmware, Residency projects included.

**Published page:** https://synthux-academy.github.io/community-instruments/ <!-- TODO: confirm final URL -->

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: fork, add `projects/<your-id>.json`, open a PR.

## Local development

Requires Node 20+.

```sh
npm ci
npm run validate          # offline checks (schema, filename/id, duplicates)
npm run validate:online   # also checks repos online: GitHub needs GITHUB_TOKEN, Codeberg works without CODEBERG_TOKEN
npm run build             # writes dist/index.html, dist/projects.json, dist/.nojekyll and copies static/
npm test                  # unit tests, using fixtures in test/fixtures/
open dist/index.html
```

To try **Upload to device**, serve `dist/` over HTTP on `localhost` (for example `python -m http.server -d dist`). From `file://` the proxy refuses the request and `projects.json` can't be read, so the dialog falls back to the file picker.

`validate.mjs` flags: `--offline` (skip online checks), `--only <id,id>` (online-check only these entries, max 10), `--all` (online-check every entry; the default without `--only`), `--dir <path>` (validate another directory), `--collections <file>` (check this collections file against the directory; defaults to `collections.json` for `projects/` and to none for any other `--dir`), `--summary <file>` (write a Markdown problem table). `build-site.mjs` takes `--dir`, `--collections` and `--out`.

To check a PR locally as a reviewer, stay on an up-to-date `main` (don't check out the PR: its scripts would run with your token) and run:

```sh
node scripts/pr-entries.mjs <pr-number> .pr-check/projects   # prints the changed ids
GITHUB_TOKEN=$(gh auth token) node scripts/validate.mjs --dir .pr-check/projects --only <ids>
```

## Tags and collections

- **Tags:** entries may list 1 to 4 `tags` from a fixed vocabulary in [`schema/project.schema.json`](schema/project.schema.json). The list and their meanings are in [CONTRIBUTING.md](CONTRIBUTING.md#tags).
- **Collections:** [`collections.json`](collections.json) groups entries into maintainer-owned collections, such as a Synthux Residency cohort. [`schema/collections.schema.json`](schema/collections.schema.json) defines the format. `validate.mjs` reports any listed id without a `projects/<id>.json` and any id listed twice in one collection. Contributors don't edit this file, and CODEOWNERS requires a maintainer review for it. Set `featured: true` on the current cohort: the page shows featured collections first, and the header links to the first featured collection's `url`.

## Directory page

`build-site.mjs` writes one static page in the `residency-2026` / synthux.academy style, dark only. Featured collections come first as card grids. Every other entry is in a table, with a badge for each collection it belongs to. Without JS, every section renders in full.

[`scripts/page-filters.js`](scripts/page-filters.js) and [`scripts/page-flash.js`](scripts/page-flash.js) are inlined as the page's only script element. `page-filters.js` adds tabs (All, one per collection, Community), tag pills, platform pills (only when more than one platform is listed) and search, and keeps the state in the URL, for example `?collection=residency-2026&tag=looper&q=tape`. It reads only the `data-*` attributes on each card and row. The Synthux Typekit stylesheet is the only external resource on load; local `file://` previews may fall back to system fonts.

### Upload to device

`page-flash.js` adds an **Upload to device** button to each Simple Touch entry. The dialog repeats the entry's summary with links to its README and releases, downloads the latest release's `.bin`, reads from its vector table whether it needs the Daisy bootloader, and writes it over WebUSB (Chrome, Edge, Opera). Other browsers get the **Releases** link and the [Daisy Web Programmer](https://flash.daisy.audio/).

- **Files:** [`static/`](static/) is copied into `dist/` as is. The first click loads `vendor/webdfu/dfu.js`, `vendor/webdfu/dfuse.js` and `flash.js` from this site. `flash.js` fetches `vendor/libdaisy/`'s bootloader only for a firmware that needs it.
- **One source:** `static/flash.js` is [`simple-touch-labels/flash.js`](https://github.com/jonwaterschoot/simple-touch-labels/blob/main/flash.js) at `e68608e`, unchanged. Fix it there, then copy it here. `page-flash.js` sets the four globals it expects (`esc`, `escAttr`, `normRepo`, `loadDirectory`); `loadDirectory` reads this site's `projects.json`.
- **Network after the click:** the release list from the GitHub or Codeberg API, then the `.bin` through Jon's Cloudflare Worker, because release files send no CORS header. GitHub files are checked against GitHub's sha256 digest; Codeberg gives none. On any error the dialog shows the **Releases** link and opens **Use a file from this computer**. The move to a Synthux-owned proxy is in [ROADMAP.md](ROADMAP.md).
- **Entry hints:** the optional `firmware` block's `asset_pattern` picks which `.bin` files to offer, and `min_bootloader` adds a warning above v6.4, the bootloader the dialog installs.

## Deployment

- [`validate.yml`](.github/workflows/validate.yml) runs on pull requests (read-only token, `pull_request` trigger). It runs **offline checks only**, so pushing to a PR repeatedly can't use up API rate limits. It also runs the site build as a smoke test and the unit tests.
- [`check-repos.yml`](.github/workflows/check-repos.yml) is run **manually by a reviewer** (Actions → "Check repos (manual)" → Run workflow → PR number). It checks the repos of the entries the PR changes, at most 10 per run, and writes the result to the job summary. It runs `main`'s scripts and reads the PR's JSON files only as data, so it is safe to use repository secrets.
- [`pages.yml`](.github/workflows/pages.yml) runs on push to `main`, weekly, and on demand. It validates offline (refusing to publish invalid data), builds `dist/`, and deploys with `actions/deploy-pages`.
- [`link-check.yml`](.github/workflows/link-check.yml) (optional) checks every listed repo weekly and keeps one tracking issue labelled `link-check` up to date. The issue lists errors and archived repos. Entries without a release and checks that could not run are only in the run log.

**Secrets:** `GITHUB_TOKEN` is provided automatically. `CODEBERG_TOKEN` is optional (a read-only Codeberg token, ideally from a bot account). Without it, Codeberg is queried anonymously.

**Setup:** in the repository settings, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

`dist/projects.json` is a stable, machine-readable list of all entries and collections (`{ schema_version, generated_at, collections, projects }`), meant for tooling such as `simple-touch-labels`. Each project in a collection also lists its collection ids in `collections`.

## Future extensions

Planned work and ideas, such as a page per firmware, are in [ROADMAP.md](ROADMAP.md).

- In the optional `firmware` block, `hardware` is not used yet.
- New fields will always be optional, so existing entries stay valid. Adding a platform means adding an enum value.
- Maintainer-controlled data is intentionally **not** in contributor-edited files. `collections.json` is the first example. A future `verified` tier or firmware hashes would follow the same pattern (a separate file owned via CODEOWNERS, or data generated by CI).
