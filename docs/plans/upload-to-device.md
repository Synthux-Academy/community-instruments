# Plan: Upload to device on the directory page

Branch: `upload-to-device`. Moved here from the "Next" section of [ROADMAP.md](../../ROADMAP.md).

Each Simple Touch entry gets an **Upload to device** button. It opens the in-browser flasher from `simple-touch-labels`: it pulls the latest release, reads where the `.bin` runs from, and writes it over WebUSB.

## Decisions

### 1. One source: `simple-touch-labels/flash.js`, copied unchanged

- `static/flash.js` is `simple-touch-labels/flash.js` at `e68608e`, byte for byte. Fixes go to `simple-touch-labels` first, then get copied here.
- `static/vendor/webdfu/` (Electrosmith's Programmer) and `static/vendor/libdaisy/` (bootloader v6.4, built-in USB, 2-second wait) are copied unchanged too, with their licenses.
- `build-site.mjs` copies `static/` into `dist/`. `flash.js` reads the bootloader from `vendor/libdaisy/` next to the page, so the paths must stay as they are.
- `flash.js` expects four globals from `simple-touch-labels`: `esc`, `escAttr`, `normRepo` (core.js) and `loadDirectory` (community.js). The page sets them before it loads `flash.js`. `loadDirectory` reads this site's own `projects.json`.

### 2. Proxy: Jon's worker for now

- Release files send no CORS header, so `flash.js` downloads them through `simple-touch-firmware.jonwtr.workers.dev`. It already accepts pages on `*.github.io`. Tested 2026-12-07 from `https://synthux-academy.github.io`: `touchbends.bin` (v0.9.1) came back with the CORS header and matched GitHub's sha256 digest.
- The move to a Synthux-owned proxy stays in ROADMAP "Waiting on Synthux".
- Without the proxy the page still works: on any proxy or release-list error the dialog shows the **Releases** link and opens **Use a file from this computer**.

| Entry | File | Integrity |
|---|---|---|
| GitHub release | Release list from the GitHub API, file through the proxy | sha256 checked against GitHub's digest |
| Codeberg release | Release list from the Codeberg API, file through the proxy | None: Forgejo gives no checksum |
| No release | Only **Use a file from this computer** | n/a |

### 3. Page weight: one inline script until the first click

- The page keeps one inline script element. `scripts/page-flash.js` is inlined into it after `page-filters.js`.
- `page-flash.js` adds the buttons. The first click loads `vendor/webdfu/dfu.js`, `vendor/webdfu/dfuse.js` and `flash.js` from this site. `flash.js` fetches the bootloader only for a firmware that needs it.
- Without JS the page has no buttons, so the no-JS page is unchanged.

### 4. Simple Touch entries only

`flash.js` tells the user to connect "the Simple Touch". Every entry targets `touch` today. Spotykach and Audrey entries get the button once `flash.js` has wording for them and someone has tested an upload on that hardware.

### 5. Firmware summary and wording

- The dialog opens with the entry's summary above the upload steps: author, description and tags, copied from the card or row, then **README** and **Releases** links. The user sees what they are about to upload and where its controls and install steps are.
- Under the links: "The README has the controls and install steps. Uploads the author's release as published. Synthux does not test it."
- Browsers without WebUSB get the download link from **Releases**, and the **Daisy Web Programmer** link from `flash.js`.
- A fuller page per firmware (manual, media, Play) is an idea in ROADMAP, not part of this branch.
- CONTRIBUTING section 1 no longer says the directory "does not flash firmware". Section 2 says releases with a `.bin` are what the button uploads.
- The `firmware` block is no longer reserved: `flash.js` already reads `asset_pattern` (which `.bin` to pick) and `min_bootloader` (adds a warning). `hardware` is still unused. Schema description, CONTRIBUTING and README say so.
- `check-repos` warns "has no releases (Upload to device on the directory page needs one)".

## Tests

- The page still has exactly one `<script` element, and its inline script names no `http://` or `https://` URL.
- Every script path the inline script loads exists in `dist/`.
- `static/flash.js` runs in a VM: the vendored bootloader reads as an internal-flash image, a QSPI header reads as `qspi`.
- Without JS, nothing new is hidden or shown.
- Headless Chrome, 2026-12-07: GitHub releases (TouchBends, Clessidra), Codeberg (Degenerator), no release (Terrarium), a QSPI firmware (TouchPlaited: bootloader steps, bootloader fetched) and the proxy blocked (Releases link and file picker).
- Hardware, 2026-12-07: Jon uploaded with the dialog to a Simple Touch, and the firmware ran.

## Not in this branch

- Proxy fallback order (synthux.academy's first, then Jon's): needs a change in `simple-touch-labels/flash.js` first. See ROADMAP.
- Spotykach and Audrey wording.
