# Plan: MultiTouch from the directory

Branch: `multitouch`. Research plan, nothing built yet.

MultiTouch (Vincent, [vincentltm/MultiTouch](https://github.com/vincentltm/MultiTouch)) is a bootloader for the Touch II that holds up to 30 firmwares in QSPI, in 3 banks, picked on the device with a voice menu. His fork of this repo ([vincentltm/community-instruments](https://github.com/vincentltm/community-instruments), live at [vincentltm.github.io/community-instruments](https://vincentltm.github.io/community-instruments/)) adds the pack builder to the directory page. Jon's notes on fitting several firmwares into one QSPI block: [multi-memory.html](https://jonwaterschoot.github.io/simple-touch-labels/multi-memory.html). Jon asked Cohort #02 to test their own firmware in the pack (Discord, 2026-12-12). Goal: every compatible entry in `projects/` ends up in MultiTouch without a manual step per firmware.

## How MultiTouch works today

- `multitouch_boot.bin` (~43 KB) replaces the Daisy bootloader in internal flash at `0x08000000`.
- The pack goes to QSPI at `0x900C0000`: a header, voice clips and up to 30 firmware slots. On boot the bootloader copies the chosen slot to AXI SRAM, RAM_D2 or the QSPI window at `0x90040000`, then jumps to it.
- `tools/sync_upstream.py` reads our `projects/` and `collections.json` every week and guesses a build config for each new entry (it looks for a Makefile).
- `tools/build_catalog.py` clones every repo at the **HEAD of its default branch**, builds it with `APP_TYPE=BOOT_SRAM` or `BOOT_QSPI`, and commits the `.bin` files to his repo. A failed build opens a `[port-needed]` issue.
- Some entries need hand-written build overrides in `tools/instruments_manifest.json`: `use_local_libs`, `LDSCRIPT`, `depends_on`, a custom `.lds`.

## Answers so far

### 1. What does a slot need?

A plain `.bin`, checked by its vector table (`tools/pack_cli.py`):

| Reset handler | Build | Limit | Slot? |
|---|---|---|---|
| `0x2400xxxx` | `BOOT_SRAM` | 480 KB | Yes, unchanged |
| `0x3000xxxx` | `BOOT_SRAM` + `tml_boot_ramd2.lds` | 256 KB code | Yes, unchanged |
| `0x9004xxxx` | `BOOT_QSPI` | 512 KB | Yes, unchanged |
| `0x0800xxxx` | `BOOT_NONE` (default) | n/a | No, needs a rebuild |

No source changes are needed. The build target is the only difference.

### 2. Can we take the latest release as it is?

Mostly not. Latest release `.bin` of every entry, probed 2026-12-13:

| Entry | Release | Runs from | Slot? |
|---|---|---|---|
| Nuut | v.0.3 | SRAM, 134 KB | Yes |
| TouchPlaited | v1.9.0 | QSPI, 461 KB | Yes |
| Terrarium, TribalTouch | no release, `.bin` in repo | QSPI, 130 KB | Yes |
| The other 12 community and residency entries | | internal flash | No |
| Official 5 (TouchBass, TouchString, AudreyTouch, TouchBloop, TouchFX) | | internal flash | No |

Two ways to get slot-ready files:

- **A. We rebuild from source** (Vincent's route). Needs an open-source licence and a repo that builds in CI. Some entries also need a hand-written build override. See [Route A: monthly rebuild](#route-a-monthly-rebuild).
- **B. Authors attach a second asset** to each release, such as `touchspore-v0.2.0-sram.bin`, built with `APP_TYPE=BOOT_SRAM`. Then nobody here compiles anything, closed-source firmware can join, and the page can fetch the file through the proxy at pack time instead of hosting copies. Keep the `BOOT_NONE` file as the main asset: a `BOOT_SRAM` file on its own needs the Daisy bootloader for a solo upload.

Inclusion is the default, with an opt-out field. Valid reasons for an author to opt out:

- **Too large:** over 480 KB as an SRAM build and over 512 KB as a QSPI build.
- **QSPI writes:** the firmware writes settings or samples at fixed QSPI addresses inside MultiTouch's range. Moving them is code work, not a build flag.
- **Speed:** code run from QSPI is slower than from internal flash. A heavy firmware that only fits as a QSPI build may glitch.
- **Support:** the author does not want bug reports from a setup they never tested.
- **Extra work:** a second build for every release. The shared release workflow (research step 5) removes most of it.

Recommended: B as the goal, A as the fallback while authors catch up. In A, build the commit of the **latest release tag**, not HEAD. The slot then runs the same version as the solo upload, and work in progress on `main` stays out of the pack.

### 3. Can we check compatibility?

In three layers:

1. **Static, automatic.** Vector table, stack pointer and size limits. `pack_cli.py`, `build_catalog.py` and `static/flash.js` already read the load address. `validate.mjs --online` can do the same on the release asset and warn.
2. **Declared by the author.** A `.bin` does not show which QSPI addresses a firmware erases or writes. MultiTouch owns `0x03E000`–`0x7CFFFF`. `PersistentStorage` at offset 0 is safe, and so is the top 192 KB (TouchPlaited writes at `0x7E0000`, TouchSpore at `0x7F0000`). This needs a field in the project JSON.
3. **Tested on hardware.** The author confirms one version in a slot. The page shows "Tested in MultiTouch: v0.2.0" or nothing.

Only layer 1 is automatic. Layers 2 and 3 are one-time fields per entry, not custom build work.

## Route A: monthly rebuild

### Hand-written overrides today

Of the 21 entries in Vincent's `tools/instruments_manifest.json`, 5 need real work:

| Entry | Override | Why |
|---|---|---|
| TouchBloop, TouchFX | `use_local_libs`, `LDSCRIPT=alt_sram.lds` | The repo ships its own linker script and its own copy of libDaisy |
| TouchTape | `make_sram_itcm` + `texture_machine_sram.lds` | Vincent wrote this linker script; it lives in his repo, not TouchTape's |
| Glór na Sí | `depends_on: touchstring`, `TOUCHSTRING_DIR` | Builds against TouchString's source |
| TouchPlaited | `submodules: thirdparty/stmlib` | Needs a git submodule |

The rest a script can decide:

- **Makefile folder** (`subdir`): `sync_upstream.py` already guesses it. An author can state it in the project JSON when the guess is wrong.
- **SRAM or QSPI:** try SRAM, then RAM_D2, then QSPI, and keep the first build that fits.

TouchTape is the fragile one: its fix lives outside the author's repo. Move that linker script into TouchTape's repo or into the project JSON.

### Pipeline

Runs in a public Synthux repo, so GitHub Actions minutes are free. Vincent's workflow already builds all 21 on a free runner with libDaisy cached.

1. **Select:** every `touch` entry without the opt-out. Read the licence from the GitHub API. MIT, GPL, BSD and Apache pass. No licence and no source is skipped (Terrarium, TribalTouch: their QSPI files already fit a slot as they are, so nothing needs building). `NOASSERTION` is checked once by hand (TouchPulsar).
2. **Build:** the commit of the latest release tag, not HEAD. Skip entries whose release asset already fits a slot (route B).
3. **Check:** vector table and size limits on every result.
4. **Publish:** deploy the `.bin` files and `catalog.json` with GitHub Pages, or attach them to a release. Do not commit them: every rebuild would grow the git history for good. Files on Pages need no proxy.
5. **Schedule:** monthly cron plus a manual run button. GitHub switches off a scheduled workflow in a public repo after 60 days without repo activity. Check whether the workflow's own runs count as activity, and plan for it being switched off.

### Failure issues

Vincent's workflow already opens `[port-needed]` issues. In the Synthux repo:

1. Each failure opens one issue per entry, labelled `multitouch-build`, with the end of the build log. A later failure updates the open issue instead of opening a new one.
2. Someone at Synthux reads it and either fixes the build or adds `multitouch-skip`. Later runs leave a skipped entry out.
3. A new release tag clears the skip and triggers a fresh try.
4. When the build passes again, the workflow closes the issue itself.

The manual work is one decision per issue: fix or skip. Mentioning the author in the issue is optional: GitHub notifies them every time.

## Research order

1. **Confirm the slot contract on hardware.** Pack the Nuut and TouchPlaited release files unchanged and run both. Cheapest test, and it proves route B.
2. **Rebuild one firmware at its release tag.** Take TouchSpore or TouchVink at `v0.2.0`, build with `APP_TYPE=BOOT_SRAM`, run it in a slot and compare with Vincent's HEAD build. Shows how much of route A is generic.
3. **List QSPI use.** Search every repo for `PersistentStorage`, `QSPIHandle` erase and write calls, and fixed addresses. Start with TouchPlaited and TouchSpore. This tells us what the declared field must hold.
4. **Draft the schema fields.** Something like `firmware.multitouch`: `asset_pattern` for the slot file, `qspi_ranges` it writes, `tested` version, an opt-out, and build hints (`subdir`, linker script) for the cases a script cannot guess. `firmware.asset_pattern` and `min_bootloader` already exist, so this extends a block `flash.js` reads.
5. **Author-side release action.** A reusable GitHub workflow or Makefile target that builds `BOOT_NONE` and `BOOT_SRAM` on a tag and attaches both. Try it on our own three repos first, then offer it to the cohort.
6. **Where builds and files live.** Vincent will not maintain it. Options: a Synthux-owned repo running the pipeline above, or a job in this repo. Route A files are hosted on Pages; route B files are fetched through the proxy at pack time. Settle the 60-day schedule question and the failure-issue labels here.
7. **Voice clips.** `generate_voice_clips.py` renders a clip with edge-tts for every new entry automatically. The ElevenLabs overrides in `tools/voices_override/` are manual. Decide whether the generated clip is good enough by default.
8. **Licences.** Redistributing a rebuilt binary is fine for MIT. Ceres is GPL-3.0: link the source and the commit. TouchPulsar is `NOASSERTION`. Terrarium and TribalTouch have no licence and no source. Their author is fine with MultiTouch using them, and plans to rebuild both repos with their own project, ondakit, so treat the current files as temporary. Confirm the licence once the new repos are out. Route B avoids hosting either way.
9. **Page integration.** His fork adds `static/multitouch.js`, `static/packer.js` and `scripts/page-multitouch.js`. Check them against the rules in [upload-to-device.md](upload-to-device.md): one inline script, scripts loaded on first click, no-JS page unchanged.

## Side issue: official firmwares in the community directory

His fork adds `projects/touchbass.json` and the other four, plus an `official` collection. They are not community projects, so they should not be cards in this directory. MultiTouch still needs them for bank A.

Proposal to check with Synthux:

- Keep `projects/` community only.
- Official firmwares come from a separate list: a Synthux-owned file, or `official.json` in this repo with its own schema, not rendered as directory cards.
- The MultiTouch catalog is the official list plus `projects/`.
- Questions for Synthux: do they want their firmwares in a community-run pack at all, and who keeps that list current?

Related: banks map to collections (A Official, B Residency, C Community) with 10 slots each. Community already has 8 entries and will pass 10.

## Notes for Vincent

- `build_catalog.py` builds HEAD, so a slot can differ from the release the solo upload uses.
- `instruments_manifest.json` stores Glór na Sí as `GlÃ³r na SÃ­`. Likely `read_text()` and `write_text()` without `encoding="utf-8"` on a Windows run.
