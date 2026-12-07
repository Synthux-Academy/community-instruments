# Roadmap

Planned work for the Synthux community directory that has no branch yet. Work in progress has its own plan in [`docs/plans/`](docs/plans/). Updated 2026-12-07.

## Waiting on Synthux

### Firmware proxy on synthux.academy

Owner: the synthux.academy maintainers (Roey). Not asked yet.

synthux.academy/firmware already runs its own proxy, `/api/firmware-proxy` (Next.js on Vercel). This directory and `residency-2026` could use it instead of Jon's personal Cloudflare Worker after two changes:

1. Send `Access-Control-Allow-Origin: https://synthux-academy.github.io` and `Vary: Origin`. Without it, a page on github.io can't read the response.
2. Accept release files from every repository listed in [`projects.json`](https://synthux-academy.github.io/community-instruments/projects.json), not only Synthux-Academy repositories.

Tested 2026-12-07: a TouchBass release file came back (121,248 bytes) without a CORS header. A Clessidra release file was refused with `"Only Synthux firmware release files on GitHub are allowed"`.

Until then, the flasher below uses Jon's worker, `simple-touch-firmware.jonwtr.workers.dev` (code in [`simple-touch-labels/proxy`](https://github.com/jonwaterschoot/simple-touch-labels/tree/main/proxy)). It already accepts pages on `*.github.io`.

## Next

### Upload to device on the directory page

An in-browser flasher like the ones in `residency-2026` and `simple-touch-labels`: `flash.js`, `vendor/webdfu/` (Electrosmith's Programmer) and libDaisy's bootloader v6.4. It gets its own branch and pull request.

- **Bootloader check:** reads where the `.bin` runs from its vector table. Internal flash needs no bootloader. QSPI or SRAM needs the Daisy bootloader: the dialog shows the steps and offers **Install bootloader**.
- **Where the file comes from:**

  | Entry | File | Integrity |
  |---|---|---|
  | GitHub release | Release list from the GitHub API (sends CORS headers), file through the proxy | sha256 checked against GitHub's digest |
  | Entry with `path` | `raw.githubusercontent.com` (sends CORS headers), no proxy. `firmware.asset_pattern` picks the file | Served by GitHub directly |
  | Codeberg release | Through the proxy | None: Forgejo gives no checksum |
  | No release | Only **Use a file from this computer** | n/a |

- **Works without a proxy:** the download link and **Use a file from this computer** never need one. On any proxy error, the dialog offers the download link and the file picker instead of failing. Proxy order: synthux.academy's (once it allows this site), then Jon's.
- **Page weight:** load `flash.js`, webdfu and the bootloader only when the dialog opens. Until then the page keeps its single inline script. The page tests and the README need to allow same-site scripts.
- **Browsers:** WebUSB works in Chrome, Edge and Opera. Other browsers get the download link and a link to the [Daisy Web Programmer](https://flash.daisy.audio/).
- **Wording:** CONTRIBUTING section 1 says the directory "does not flash firmware". Update it, and add a line to the dialog: "Uploads the author's release as published. Synthux does not test it."
- **One source:** `simple-touch-labels/flash.js` is the original. Copy from there instead of keeping a third variant.

## Follow-ups

- **TouchTape:** set `repo` to `https://github.com/NikitaLoginov/touch_tape` and drop `path` once that repository has a release.
- **Fonts:** the Typekit kit uses `font-display: auto`, so text can stay invisible for up to 3 s on a slow connection. Switch the kit to `swap` in Adobe Fonts. This also fixes `residency-2026`.
- **TribalTouch:** the description in `projects/tribaltouch.json` ends with a space.
