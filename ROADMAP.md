# Roadmap

Planned work for the Synthux community directory that has no branch yet. Work in progress has its own plan in `docs/plans/` on its branch, listed below. Updated 2026-12-22.

## In progress

- **MultiTouch:** research plan on the [`multitouch`](https://github.com/Synthux-Academy/community-instruments/tree/multitouch) branch ([plan](https://github.com/Synthux-Academy/community-instruments/blob/multitouch/docs/plans/multitouch.md)). Goal: every compatible entry ends up in Vincent's MultiTouch packs without a manual step per firmware. It may need entry fields too, such as which build fits a slot. See [A page per firmware](#a-page-per-firmware).

## Waiting on Synthux

### Firmware proxy on synthux.academy

Owner: the synthux.academy maintainers (Roey). Not asked yet.

**Upload to device** ([plan](docs/plans/upload-to-device.md)) downloads release files through Jon's personal Cloudflare Worker, `simple-touch-firmware.jonwtr.workers.dev` (code in [`simple-touch-labels/proxy`](https://github.com/jonwaterschoot/simple-touch-labels/tree/main/proxy)). It accepts pages on `*.github.io`. A Synthux page should not depend on a personal account, so this moves to a Synthux-owned proxy once there is one. Until then, if the worker stops, the dialog falls back to the **Releases** link and **Use a file from this computer**.

synthux.academy/firmware already runs its own proxy, `/api/firmware-proxy` (Next.js on Vercel). This directory and `residency-2026` could use it after two changes:

1. Send `Access-Control-Allow-Origin: https://synthux-academy.github.io` and `Vary: Origin`. Without it, a page on github.io can't read the response.
2. Accept release files from every repository listed in [`projects.json`](https://synthux-academy.github.io/community-instruments/projects.json), not only Synthux-Academy repositories.

Tested 2026-12-07: a TouchBass release file came back (121,248 bytes) without a CORS header. A Clessidra release file was refused with `"Only Synthux firmware release files on GitHub are allowed"`.

Once both are done: make `FIRMWARE_PROXY` in `simple-touch-labels/flash.js` try synthux.academy's proxy first and Jon's second, then copy the file to `static/flash.js` here and to `residency-2026`.

## Ideas

### A field for project links

`author.url` is "a link to your homepage or profile". 5 of 16 entries use it for the project's own site instead: Clessidra, Nuut and Glór na Sí (from the Residency drafts), TouchCreek and TouchPulsar (from their author). TouchBends' web app and manual, `https://vincentltm.github.io/TouchBendsWeb/`, have no place in its entry.

- **Candidate:** an optional `links`, in the same shape as `listing.links` in `simple-touch-labels.json`: up to 4, each an `https://` address or `{ "url", "text" }`. The library can then read both the same way.
- **Once it lands:** move the five project sites into `links`, add TouchBends' web app, and ask each author which link they want as `author.url`.
- Decide it with the other fields in [A page per firmware](#a-page-per-firmware).

### Firmware in the repository, without a release

Terrarium and TribalTouch (ymillion) keep their `.bin` at the root of the repository and have no release. **Upload to device** then tells the user to find the `.bin` in the repository. ymillion was asked to publish releases and plans a remake of both firmwares, so the entries stay as they are until then.

- **Candidate:** an optional `firmware.file`, the path of the `.bin` in the repository, such as `Terrarium-V1.bin`. GitHub serves repository files with `Access-Control-Allow-Origin: *` (checked 2026-12-22), so `flash.js` could load them without the proxy.
- **Policy:** decide whether a new entry needs a release. Today a missing release is a warning, and the entry is accepted.
- The weekly link check leaves "no releases" out of its tracking issue. The run log still lists it.

### A page per firmware

Today an entry is one card or table row: name, author, description, tags and the repository link. The **Upload to device** dialog repeats that summary and links to the README and releases, but the controls and the manual stay in each repository.

`simple-touch-labels` shows what a fuller entry could hold. Its [library](https://jonwaterschoot.github.io/simple-touch-labels/) reads this directory's `projects.json` and gives each Simple Touch entry a card with a manual (control map from the firmware's `simple-touch-labels.json`), the latest release, videos, sounds and a Play button for a browser build. It already opens any entry by id: `?community=<id>`.

Questions to settle first:

- **Where it lives:** a generated page per entry on this site (`/<id>/`), or a link to the `simple-touch-labels` library. The library is on Jon's personal site, so a Synthux page would depend on it the same way it depends on the proxy.
- **What the entry holds:** new optional fields, or read the firmware's own `simple-touch-labels.json` at build time. The label file keeps the data with the author. New fields keep it in this repository's review. Tags could be the model: the entry holds them, and the library reads the label file's tags only for an entry without them.
- **Fields to consider:** what the label file's `listing` and `web` blocks hold today: project links, a card image, video, sound, and a browser build for Play.
- **MultiTouch:** its plan may add fields, such as which build fits a slot (`firmware.hardware` is still unused). Decide both together.
- **Other platforms:** the label format is for the Simple Touch. Spotykach and Audrey would need their own control maps, or a page without one.

## Follow-ups

- **Fonts:** the Typekit kit uses `font-display: auto`, so text can stay invisible for up to 3 s on a slow connection. Switch the kit to `swap` in Adobe Fonts. This also fixes `residency-2026`.
- **TribalTouch:** the description in `projects/tribaltouch.json` ends with a space.
- **Upload to device on Spotykach and Audrey:** `flash.js` tells the user to connect "the Simple Touch", so only Simple Touch entries get the button. Other platforms need their own wording in `simple-touch-labels/flash.js` and an upload tested on the hardware.
