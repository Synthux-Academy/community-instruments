# Plan: Residency 2026, collections, tags and filtering

Branch: `residency-collections-tags`. Status: Phases 0 to 3 done. Phase 4 (`simple-touch-labels`) not started.

## Goals

1. List the 8 Residency 2026 firmwares from `Synthux-Academy/residency-2026`.
2. Keep Synthux programs (`residency-2026`, later `residency-2027`) separate from descriptive tags (`synth`, `fx`, `looper`).
3. Promote the current cohort at the top of the page, with tabs and filters for the full list.
4. Make `community-instruments` the source of tags for `simple-touch-labels`.
5. Update the notice so it covers independent makers and Residency artists.
6. Apply the `residency-2026` / `synthux.academy` visual style.

---

## Decisions

### 1. Cohorts live in a maintainer-owned `collections.json`

Not ticked in the draft. Assumed, because decisions 4 and 5 read collections from this file.

- `collections.json` at the repo root, validated by `schema/collections.schema.json`.
- Each collection: `id`, `title`, `description`, optional `url` (showcase page), `featured` (boolean), `projects` (ordered list of project ids).
- `validate.mjs` errors when a listed id has no `projects/<id>.json`, or when an id is listed twice in one collection.
- Collection ids `all` and `community` are reserved, because the page uses them for tabs.
- `collections.json` is checked only against `projects/`. Any other `--dir` (fixtures, `check-repos.yml`) skips it unless `--collections <file>` is passed. `validate.mjs` and `build-site.mjs` both take the flag.
- `validate.yml` also runs on PRs that change only `collections.json`.
- `build-site.mjs` exports `collections` at the top level of `dist/projects.json` and adds `collections: [...]` to each member project.
- Next cohort: add `residency-2027` with `featured: true` and set `residency-2026` to `featured: false`. A non-featured collection keeps its tab.
- Protection: add `/collections.json` to `.github/CODEOWNERS`. `@Synthux-Academy/maintainers` is a real team with the `maintain` role, and the `main` ruleset already requires code owner review (see open point 2).

### 2. Optional `path` field for firmwares inside a monorepo

TouchTape and Touch PING stay in `Synthux-Academy/residency-2026` (`touchtape/`, `touch-ping/`).

- Schema: optional `path`, relative folder, pattern `^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)*$` (no leading slash, no `..`).
- Duplicate check key: `repo + path + platform`.
- Page link: `<repo>/tree/HEAD/<path>` on GitHub, `<repo>/src/HEAD/<path>` on Codeberg (Forgejo has no `tree/HEAD` route; `src/HEAD` redirects to the default branch). `projectUrl()` in `scripts/hosts.mjs` builds both. No extra `homepage` field.
- Online checks (`scripts/hosts.mjs`) for `path` entries: the folder must exist and hold a README. Skip the releases check, because monorepo releases are shared between entries.
- Prerequisite in `residency-2026`: add a `README.md` to `touchtape/` (from `touchtape_notion.md`) and to `touch-ping/` (linking `TOUCH_PING_MANUAL.pdf`). Done in `residency-2026` commit `5284736`.
- TouchTape is moving to the author's own repo, `NikitaLoginov/touch_tape`. It is public and has source, a LICENSE and the original Notion-style README. The new folder README is not in it yet, and it has no release yet. Keep the `residency-2026` + `path` entry until it has a release. Then set `repo` to `https://github.com/NikitaLoginov/touch_tape` and drop `path`: a one-file change to `projects/touchtape.json`.
- `simple-touch-labels` changes are listed in Phase 4.

### 3. Tags: controlled enum, lowercase slugs

- Optional `tags` array in `project.schema.json`: unique items, 1 to 4, values from an `enum`.
- Vocabulary (13): `synth`, `fx`, `sampler`, `looper`, `drum`, `sequencer`, `granular`, `drone`, `ambient`, `generative`, `experimental`, `midi`, `utility`.
- Percussion maps to `drum`, filter banks to `fx`. Add `filter` as a one-line schema change when an entry needs it. None of the 16 drafts does.
- Display labels on the page: capitalize the slug, with two exceptions (`fx` → `FX`, `midi` → `MIDI`).
- `simple-touch-labels` already matches tags case-insensitively (`tagKey`) and maps them onto `TAG_SUGGEST` spellings, so it needs no new label table.

### 4. `community-instruments` is the source of truth for tags and collections

- `projects/<id>.json` holds `tags`. `dist/projects.json` exposes `tags` and `collections`.
- `simple-touch-labels/scripts/community-index.mjs` uses `p.tags` when present and falls back to `listing.tags` from `simple-touch-labels.json` only when `p.tags` is missing. No union.
- `simple-touch-labels/editor.html` prefills tags from the `dirList` entry and writes them into `dirEntry()` as enum slugs, max 4. `dirProblems()` reports any tag it had to drop.
- `listing.tags` stays as a deprecated fallback. Mark it deprecated in `SPEC.md` and in the label schema description.

### 5. Layout: tabs, featured section, filters, small inline script

Tabs:
- `All (16)`, one tab per collection (featured first), `Community (8)`. Generated from `collections.json`.
- `Community` means projects in no collection.

`All` tab:
- Each featured collection renders first as its own section: title, description, showcase link, card grid.
- Every other project renders below in one table: community projects plus members of non-featured collections, with a collection badge.

Filter bar:
- Tag pills, built from tags in use.
- Platform pills, shown only when more than one platform is listed. All 16 entries are `touch` today, so they stay hidden.
- Search box over name, description and author.
- Matching: any selected tag (OR), combined with tab, platform and search (AND).
- Live counts. Empty sections are hidden.
- URL state with slugs: `?collection=residency-2026&tag=looper&tag=granular&q=tape`.

Script:
- One inline `<script>`, no dependencies, no embedded JSON. It reads `data-tags`, `data-platform` and `data-collections` from each `[data-project]` card or row and toggles `hidden`. Cards and rows share the same code.
- Without JS, every section and table renders in full. The filter bar ships with `hidden` and the script reveals it.
- Expected size: 120 to 150 lines. Actual: about 115, in `scripts/page-filters.js`. `build-site.mjs` inlines the file and refuses one that contains `<script`, `</script` or `<!--`.
- `test/validate.test.mjs`: allow exactly one inline `<script>` without `src`. Still forbid `<script src`, `<img`, `<iframe` and `@import`. Keep the XSS and escaping tests.

### 6. Notice banner copy

> Projects listed here are created and maintained by independent makers and Synthux Residency artists. Each firmware has its own setup, controls and quirks. Read the author's documentation, manual and install instructions in their repository before flashing.

- Replace the notice in `scripts/build-site.mjs`.
- The banner carries no testing statement. `README.md` (line 5), `CONTRIBUTING.md` (section 1) and the PR template keep it. See open point 1.

### 7. Visual style

- **Shell:** full `residency-2026` / `synthux.academy` shell. Sticky topbar with the inline SVG Synthux wordmark, `Community Projects` eyebrow and buttons: `Add your project`, the featured collection (title and `url` from `collections.json`, e.g. `Residency 2026 ↗`), `Synthux Firmware ↗` (`https://www.synthux.academy/firmware`), `GitHub Repo ↗`.
- **Palette:** `#000000` page, `#1a1a1a` / `#222222` panels, `#3b3b3b` borders, `#f0e0a8` cream for links, active tabs, selected pills and the `.banner` notice bar. Dark hover inversion.
- **Lists:** text-only card grid (`.instrument-grid`: title, author, description, tag pills) for featured collections. Compact table (name, description, tags, author, platform) for the rest. On narrow screens the table rows stack.
- **Fonts:** Synthux Typekit `https://use.typekit.net/sya2lhc.css` (`altivo`, `fractul-variable`) with a system font fallback. The kit already serves `synthux-academy.github.io/residency-2026/`, the same host as this page. Local `file://` previews fall back to system fonts. The test allows this one `<link>`.
- **Colour scheme:** dark only. Remove the `prefers-color-scheme` block and set `color-scheme: dark`.
- **Wordmark:** `scripts/wordmark.svg`, copied verbatim from the `residency-2026` page.
- **Font loading:** the kit uses `font-display: auto`, so text can stay invisible for up to 3 s on a slow connection (same as `residency-2026`). Switching the kit to `swap` in Adobe Fonts would fix both pages.

---

## Open points (settled in Phase 0)

1. **Non-endorsement line.** Settled: Synthux selects Residency projects but does not test or audit any listed firmware, Residency projects included. The old "does not review" wording is dropped, because maintainers do review each entry (CONTRIBUTING section 5).
   - `README.md` line 5: "Listing is not endorsement. Maintainers check each entry and Synthux selects the Residency projects, but Synthux does not test or audit listed firmware, Residency projects included."
   - `CONTRIBUTING.md` section 1: same statement, with a link to section 5 and a sentence on the Residency collections.
   - `.github/PULL_REQUEST_TEMPLATE.md` already says "Synthux does not test or audit listed firmware". No change.
   - The 6A banner stays as written.
2. **CODEOWNERS team.** Settled: `@Synthux-Academy/maintainers` was never a placeholder. It is a real team (jonwaterschoot, bleeptools, ConatusM) with the `maintain` role on this repo, and GitHub reports no CODEOWNERS errors. The stale TODO line is removed.
   - The `main` ruleset already requires 1 approving review, code owner review and squash merges, and dismisses stale reviews on push. No settings change needed.
   - The ruleset has bypass actors (this account can bypass), so code owner review protects `collections.json` only against contributors without bypass rights.

---

## Data shapes

### `collections.json`

```json
{
  "schema_version": 1,
  "collections": [
    {
      "id": "residency-2026",
      "title": "Residency 2026",
      "description": "Eight Simple Touch 2 firmwares from Cohort #02 of the Synthux Residency.",
      "url": "https://synthux-academy.github.io/residency-2026/",
      "featured": true,
      "projects": ["clessidra", "touchbends", "lapses", "nuut", "glor-na-si", "touchtape", "ceres", "touch-ping"]
    }
  ]
}
```

### `projects/<id>.json`

```json
{
  "schema_version": 1,
  "id": "clessidra",
  "name": "Clessidra",
  "description": "A real-time granular touch sampler inspired by the hourglass for stretching, freezing and slicing time.",
  "author": { "name": "Francesco Di Maggio", "url": "https://francescodimaggio.nl/clessidra/" },
  "repo": "https://github.com/francesco-di-maggio/clessidra",
  "platform": "touch",
  "tags": ["granular", "sampler"]
}
```

Monorepo entry:

```json
{
  "schema_version": 1,
  "id": "touchtape",
  "name": "TouchTape",
  "description": "A digital vintage tape looper with aging, tape textures and noise, inspired by Basinski's Disintegration Loops.",
  "author": { "name": "Mykyta Loginov" },
  "repo": "https://github.com/Synthux-Academy/residency-2026",
  "path": "touchtape",
  "platform": "touch",
  "tags": ["looper", "fx"]
}
```

### `dist/projects.json`

```json
{
  "schema_version": 1,
  "generated_at": "2026-12-07T16:00:00.000Z",
  "collections": [
    {
      "id": "residency-2026",
      "title": "Residency 2026",
      "description": "Eight Simple Touch 2 firmwares from Cohort #02 of the Synthux Residency.",
      "url": "https://synthux-academy.github.io/residency-2026/",
      "featured": true,
      "projects": ["clessidra", "touchbends", "lapses", "nuut", "glor-na-si", "touchtape", "ceres", "touch-ping"]
    }
  ],
  "projects": [
    {
      "schema_version": 1,
      "id": "clessidra",
      "name": "Clessidra",
      "description": "...",
      "author": { "name": "Francesco Di Maggio", "url": "https://francescodimaggio.nl/clessidra/" },
      "repo": "https://github.com/francesco-di-maggio/clessidra",
      "platform": "touch",
      "tags": ["granular", "sampler"],
      "collections": ["residency-2026"]
    }
  ]
}
```

`schema_version` stays `1`: `tags`, `path` and `collections` are additive and optional.

---

## Entries and tags

### Residency 2026 (8 new, all `platform: "touch"`)

| ID | Name | Author | Repo | Tags | Notes |
|---|---|---|---|---|---|
| `clessidra` | Clessidra | Francesco Di Maggio | `francesco-di-maggio/clessidra` | `granular`, `sampler` | Releases, website |
| `touchbends` | TouchBends | Vincent Maurer | `vincentltm/TouchBends` | `fx`, `looper`, `experimental` | Releases, README |
| `lapses` | Lapses | Ben Hoang | `Oran2009/lapses` | `drone`, `synth` | Release `v0.1` with `lapses.bin` (published 2026-11-30) |
| `nuut` | Nuut | Daniela Bevilacqua (Elaviolet) | `elaviolet/nuut` | `generative`, `synth`, `midi` | Needs QSPI bootloader (author's manual) |
| `glor-na-si` | Glór na Sí: Voice of the Mound | Joe Holland (SquareWave Studio) | `squarewave-studio/glor-na-si` | `looper`, `sampler`, `ambient` | Releases, browser demo |
| `touchtape` | TouchTape | Mykyta Loginov | `Synthux-Academy/residency-2026`, path `touchtape` | `looper`, `fx` | Folder README added. Moves to `NikitaLoginov/touch_tape` once it has a release |
| `ceres` | Ceres | Chris Ades (Volt Arcana) | `chrisades/Ceres` | `synth`, `experimental` | Releases, README |
| `touch-ping` | Touch PING | Hudson Kwantes | `Synthux-Academy/residency-2026`, path `touch-ping` | `drum`, `fx`, `experimental` | Folder README added |

### Community (8 existing, add `tags`)

| ID | Name | Author | Tags |
|---|---|---|---|
| `degenerator` | TouchDegenerator | Joep Vermaat | `looper`, `fx`, `ambient` |
| `terrarium` | Terrarium | ymillion | `generative`, `ambient`, `synth` |
| `touchcreek` | TouchCreek | Petr Vlk | `synth`, `ambient`, `midi` |
| `touchplaited` | TouchPlaited | Jon Waterschoot | `synth`, `drum`, `sequencer` |
| `touchpulsar` | TouchPulsar | Petr Vlk | `synth`, `experimental`, `midi` |
| `touchspore` | TouchSpore | Jon Waterschoot | `generative`, `ambient` |
| `touchvink` | TouchVink | Jon Waterschoot | `fx`, `experimental` |
| `tribaltouch` | TribalTouch | ymillion | `drum`, `generative` |

---

## Implementation checklist

### Phase 0: prerequisites
- [x] `residency-2026`: add `touchtape/README.md` and `touch-ping/README.md` (commit `5284736`, on `main`).
- [x] Settle open points 1 and 2: README and CONTRIBUTING testing statement, CODEOWNERS TODO removed.

### Phase 1: schema and validation
- [x] `schema/project.schema.json`: add optional `tags` (enum, 1 to 4, unique) and optional `path`.
- [x] Add `schema/collections.schema.json` and `collections.json` (empty until Phase 2). Add `/collections.json` to `.github/CODEOWNERS`.
- [x] `scripts/lib.mjs`: validate `collections.json` against `projects/`, key duplicates on `repo + path + platform`, readable Ajv messages for `tags` and `path`.
- [x] `scripts/hosts.mjs`: for `path` entries, check the folder and its README, skip releases. Checked against the real `touchtape/` and `touch-ping/` folders.
- [x] `test/fixtures/broken/extra-prop.json`: switch the unknown key from `"tags"` to `"banana"`. Add pass and fail fixtures for `tags`, `path` and `collections.json`.
- [x] Update `templates/example-project.json`, `CONTRIBUTING.md` (field reference) and `README.md`.

### Phase 2: project data
- [x] Add the 8 Residency 2026 entries (single-line descriptions, max 200 characters).
- [x] Fill `collections.json` with `residency-2026`.
- [x] Add `tags` to the 8 existing entries.
- [x] Run `npm run validate` and `npm run validate:online` (with `GITHUB_TOKEN`): 16 entries, 1 collection, 0 errors. Two warnings, both on existing entries: `terrarium` and `tribaltouch` have no releases.

### Phase 3: directory page
- [x] Visual shell: topbar, palette, `.banner` notice with the new copy, Typekit link, dark only.
- [x] Featured collection section with card grid. Table for everything else, with tag pills and collection badges.
- [x] Tabs, filter bar and URL state in one inline script, driven by `data-*` attributes.
- [x] Emit `collections` (top level and per project) and `tags` in `dist/projects.json`.
- [x] Update `test/validate.test.mjs` for the inline script and the Typekit link. Run `npm test` and `npm run build`.
- [x] Check `dist/index.html` on desktop, on a narrow viewport and with JS disabled. Checked in headless Chrome: screenshots at 1280 px and 390 px, a script-free copy, 8 URL states (`--dump-dom`) and a click-through of tabs, pills, search and "Clear filters".

### Phase 4: `simple-touch-labels`
- [ ] `scripts/community-index.mjs`: use `p.tags` (fallback `listing.tags`) and `p.collections`. For `path` entries, read the label file and README from the folder and skip the release lookup.
- [ ] `editor.html`: match directory entries on `repo + path`, not only `repo`. Prefill tags from `dirList` and write them into `dirEntry()` as enum slugs.
- [ ] Mark `listing.tags` deprecated in `SPEC.md` and `schema/simple-touch-labels.schema.json`.
- [ ] `community.js`: Residency 2026 badge and filter.
- [ ] Re-run `node scripts/community-index.mjs` and check all 16 cards.
