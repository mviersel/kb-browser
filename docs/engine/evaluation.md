# Engine decision evidence

Source inspection, 2026-12-26. Links to moving branches describe observations on this date.
Patch presence establishes intent; a release, its actual build flags and its runtime behavior
need separate evidence. No candidate passed a runtime test in M0.

## Extension constraint

* Chrome's [timeline](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline)
  ends the enterprise exception at 139 and reports removal of remaining MV2 listings
  on 2026-08-31. Old instructions relying on flags, enterprise policy or a Store reinstall
  are obsolete for Chrome. Downstream Chromium can differ.
* The [full manifest](https://github.com/gorhill/uBlock/blob/HEAD/platform/chromium/manifest.json)
  declares MV2 and `webRequestBlocking`. Chrome's [API documentation](https://developer.chrome.com/docs/extensions/reference/api/webRequest)
  restricts that permission for most MV3 extensions. Test persistent background execution,
  request cancellation and redirects, host grants, storage, content scripts, cosmetic filters,
  popup, settings and asset refresh. Accepting a manifest alone proves very little.
* [Ungoogled Chromium f14b2da7](https://github.com/ungoogled-software/ungoogled-chromium/blob/f14b2da7fafc8546ae2b303fcbb5df360ecb04a3/patches/series)
  includes `extensions-manifestv2.patch` and `disable-webstore-urls.patch`. The
  [former](https://github.com/ungoogled-software/ungoogled-chromium/blob/f14b2da7fafc8546ae2b303fcbb5df360ecb04a3/patches/core/ungoogled-chromium/extensions-manifestv2.patch)
  alters legacy disablement and manifest checks. No evidence there of a turnkey full uBO
  bundle or reliable automatic Store updates.
* [Helium 1e76334f](https://github.com/imputnet/helium/blob/1e76334f58f7e5b8098e1724c1196fb901cdd759/patches/series)
  layers MV2 changes, extension download proxy and platform changes, Store UI fixes
  and uBO patches. [ComponentLoader::AddUBlock](https://github.com/imputnet/helium/blob/1e76334f58f7e5b8098e1724c1196fb901cdd759/patches/helium/core/ublock-install-as-component.patch)
  and [vendor metadata](https://github.com/imputnet/helium/blob/1e76334f58f7e5b8098e1724c1196fb901cdd759/chromium/third_party/ublock/README.chromium)
  identify a component using **imputnet/uBlock**. Audit fork parity, service dependencies,
  component privileges, persistence and removability. Do not copy the whole series blindly.
* [Ardia 5c331b66](https://github.com/ardia-browser/ardia/tree/5c331b666a0c55aa1d8f19edd3ca4848f2f6cf38)
  documents Rust/GPUI and matching ArdiaCore artifacts. Its
  [component patch](https://github.com/ardia-browser/ardia/blob/5c331b666a0c55aa1d8f19edd3ca4848f2f6cf38/engine/patches/chromium-helium-ublock-off.patch)
  disables Helium's copy for per-profile loading. [ubo.sh](https://github.com/ardia-browser/ardia/blob/5c331b666a0c55aa1d8f19edd3ca4848f2f6cf38/packages/ardiacore/scripts/ubo.sh)
  pins an imputnet Chromium archive; `scripts/lib/ublock-pinned.mjs` verifies SHA-256.
  Its [Store patch](https://github.com/ardia-browser/ardia/blob/5c331b666a0c55aa1d8f19edd3ca4848f2f6cf38/engine/patches/chromium-webstore-direct.patch)
  describes restoring direct Google downloads and CUP response checks, while noting
  unenforced content verification. Neither path establishes kb-browser's required integrity.

## Comparison

These are engineering estimates. Base distribution and UI host are independent decisions.
All candidates need platform-specific sandbox and packaging tests.

| Candidate | Store / APIs / full uBO | Security and updates | UI, Rust, maturity | Build, distribution, productivity and ownership |
|---|---|---|---|---|
| Custom Chrome + separate GPUI shell | Keep Chrome services; must bridge actions, prompts, popup windows and profiles; same MV2 work as base | Extra IPC authority, handle lifetime and version skew; ship matched pairs | Maximum freedom, native Rust; experimental compositor and focus bridge | Heavy engine CI plus three surface integrations; fast shell iteration only after bridge; highest initial cost |
| Helium-derived Chrome + Views | Best starting evidence for Store and full blocker; removal and signing uncertain | Review proxy, privacy patches, service removals and inherited privileges every roll | Mature native Chrome controls, moderate freedom, C++ first | Expensive builds and downstream lag; quickest path to testing existing behavior |
| Ungoogled-derived + Views | MV2 patch; restore trusted Store path and package uBO ourselves | Fewer inherited services; audit lost protections and own updater | Same native UI and optional Rust bridge | Large builds, more local extension work; fallback if Helium delta too wide |
| Direct Chromium + Views | Full Chrome browser layer; own Store eligibility, MV2 restoration and blocker | Shortest path to upstream fixes; own all compatibility patches | Mature, best integration with Chrome prompts; internal C++ churn | Heavy GN builds; fewer patch suppliers, largest independent compatibility investment |
| CEF | Chrome style promising; Store install/update, APIs and uBO unproven; Alloy lacks equivalent guarantees | Must track CEF releases and sandbox helpers; custom MV2 likely means a fork | Mature embedding API; Rust bindings and window routing extra | Binary distribution helps until patches require custom CEF builds; defer |
| Qt WebEngine | Profile package manager exists; no demonstrated full gate | Qt Chromium cadence plus custom patches | Mature Qt UI, extra Rust bridge | Convenient SDK; custom engine and redistribution burden if patched; exclude pending evidence |
| Electron | No demonstrated required Store and full blocker path | Additional JS/native privilege boundary and release cadence | Flexible JS UI; separate Rust integration | Quick experiments, packaging another runtime; excluded from production shortlist |

[CEF runtime header](https://github.com/chromiumembedded/cef/blob/HEAD/include/internal/cef_types_runtime.h)
distinguishes Chrome UI from Alloy and requires Alloy for windowless rendering.
Older examples using request-context extension calls are unsafe design assumptions;
the inspected [header](https://github.com/chromiumembedded/cef/blob/HEAD/include/cef_request_context.h)
did not expose them. [Qt's manager](https://doc.qt.io/qt-6/qwebengineextensionmanager.html)
documents local zip/directory installation disabled at startup. Neither establishes Store parity.

## Interaction references

* [GPUI](https://github.com/zed-industries/gpui) advertises all three desktops and warns
  of breaking pre-1.0 changes. [Zed](https://github.com/zed-industries/zed/blob/HEAD/Cargo.toml)
  pins GPUI externally; older in-tree paths have moved. Its [palette](https://github.com/zed-industries/zed/blob/HEAD/crates/command_palette/src/command_palette.rs)
  dispatches actions through the window. Reuse that separation conceptually.
* [qutebrowser ModeManager](https://github.com/qutebrowser/qutebrowser/blob/HEAD/qutebrowser/keyinput/modeman.py)
  routes events by mode. [Vimium LinkHintsMode](https://github.com/philc/vimium/blob/HEAD/content_scripts/link_hints.js)
  demonstrates document-local hinting. Browser-owned authorization is still required.
* [fzf algo.go](https://github.com/junegunn/fzf/blob/HEAD/src/algo/algo.go) documents
  dynamic-programming alignment, boundary and consecutive bonuses. Benchmark an independent
  bounded scorer before choosing a library. No reference UI or implementation was imported.
