# M1 Linux evidence · 2026-12-26

**Decision: continue with the Chromium browser layer. Reject stock Helium's blocker
packaging for production.** The offline experiment establishes an alternative for Linux.
It does not clear the M1 gate. No production binary was built.

## What ran

Linux x86-64, kernel 7.3.9-2-cachyos, unprivileged user, Node 26.15.1 and Python 3.14.
Helium 0.23.4.1 reported Chromium 159.0.8154.112, matching the first entry in Google's
[Linux stable feed](https://versionhistory.googleapis.com/v1/chrome/platforms/linux/channels/stable/versions?pageSize=3)
on the test date. See [pins and SHA-256 values](../../engine/baseline.json).
The [binary release](https://github.com/imputnet/helium-linux/releases/tag/0.23.4.1)
and both CRX files matched GitHub release digests. Cross-checked the Helium signer
against the [AUR package](https://aur.archlinux.org/cgit/aur.git/plain/PKGBUILD?h=helium-browser-bin)
and the publisher. This corroborates the fingerprint; independent project sign-off is pending.

```text
[GNUPG:] VALIDSIG BE677C1989D35EAB2C5F26C9351601AD01D6378E 2026-12-18 1797586126 0 4 0 22 10 00 BE677C1989D35EAB2C5F26C9351601AD01D6378E
```

The probe runs headless with fresh temporary storage, a private DevTools pipe, no
listening debugging port, no external network, no host profile and no sandbox overrides.
Bubblewrap isolates namespaces and mounts; it shares the kernel. Missing desktop bus
and font configuration diagnostics are expected. This cannot validate UI or live services.

| Observation | Result |
|---|---|
| `chrome://sandbox` | Namespace, PID and network namespaces and Seccomp-BPF enabled. Yama broker protection yes, non-broker no. |
| Renderer OS checks | All sampled renderer processes reported `NoNewPrivs: 1`, `Seccomp: 2` |
| `fixture.test` embedding `127.0.0.1` | Separate iframe target, cross-origin DOM access threw `SecurityError` |
| Self-signed HTTPS script request | `net::ERR_CERT_AUTHORITY_INVALID` for the tracked resource |
| Stock `blockjmkbacgjkknlgpkjjiijinjdanf` | Full uBO 1.77.4 enabled, `HELIUM_COMPONENT`, `mustRemainInstalled: true` — fails removal policy |
| External `blockkimnmffmmiiiikgeeoohkcccoob` | Full imputnet/uBlock 1.77.4 enabled, `mustRemainInstalled: false`, `userMayModify: true`; browser reported location `UNKNOWN` |
| Both configurations separately | MV2, `webRequestBlocking`, background page; local test script reached server once before a custom rule, zero times with rule, once after clearing it |
| Ordinary package replacement | Installed 1.78.2 over 1.77.4 on restart with same ID, enabled; original component remained disabled |
| Disable and restart | External package stayed disabled; separate fresh user-data directory had it enabled |
| Incorrect fixture digest | Swapping package inputs stopped staging at the digest assertion |

## Packaging implications

On Linux, [Chrome paths](https://github.com/chromium/chromium/blob/320e043c27115e490236803d38a3bac84239eff5/chrome/common/chrome_paths.cc)
and [external provider](https://github.com/chromium/chromium/blob/320e043c27115e490236803d38a3bac84239eff5/chrome/browser/extensions/external_provider_impl.cc)
support a module-relative `extensions/<id>.json` pointing to an `external_crx` and
`external_version`. The trial mounted those files in disposable storage. No forced policy,
unpacked extension or profile preference edit was used. Both copies initially load on
stock Helium; the trial disabled the component through the extensions management API
before exercising the external copy. Fresh directories demonstrated the duplicate again.

[The candidate patch](../../engine/patches/0001-skip-component-ubo.patch) removes the
unconditional registration. A follow-up check found that `fixups-component-setup.patch`
changed the context after the initial test. The corrected patch applies to the pinned
Chromium file after all three Helium patches touching that file and preserves
`AddExtstoreFixups()`. See [builder](linux-build.md). This is a source check only.
Only use in a lab build with the external package staged; by itself it removes default blocking. Remove
unused component resources and special privileges before shipping. Require one blocker
active before first normal navigation. Recheck user removal across a real upgrade.

Neither CRX manifest specified an update URL. Local file replacement demonstrates a
package delivery mechanism. Production still requires authenticated version metadata,
signer continuity, anti-rollback and independent update distribution. Audit the fork
against upstream and check legal terms. No claim of Store or remote filter refresh here.

## Graphical follow-up · 2026-12-26

Ran the packaged binary under Xvfb 26.1.0 in the same private network and mount
namespaces with Mesa EGL. A fresh test-only NSS database trusted the `lists.test`
fixture certificate. The unrelated self-signed script still failed with
`ERR_CERT_AUTHORITY_INVALID`. No host certificate or profile was modified.

* Imported an HTTPS list into the external uBO 1.77.4 dashboard. Requested two
  refreshes via the list's cache control. Server observations for versions 1, 2, 3:
  script loaded / 1 hit, blocked / 0 hits, loaded / 1 hit. This tests explicit
  refresh of a controlled list; scheduled public list updates remain unverified.
* In the second disposable data directory clicked the ordinary package's Remove
  button and confirmed the native prompt. `chrome.management` reported it absent.
  Staged 1.78.2, reopened that directory and observed absence again after three
  seconds. This is a package update check, not an engine upgrade. The original
  component remained in this stock build. Do not ship both copies.
* The vendor GN configuration sets `safe_browsing_mode=0`. Chromium's
  [definition](https://github.com/chromium/chromium/blob/320e043c27115e490236803d38a3bac84239eff5/components/safe_browsing/buildflags.gni)
  identifies mode 1 as full desktop support. Vendor service substitutions may
  independently affect protection. Sandbox results alone cannot clear this risk.

## Reproduce offline tests

Requires a disposable Arch-style Linux x86-64 environment with `/usr/lib` and `/usr/bin`,
unprivileged namespaces, Bubblewrap, coreutils, OpenSSL, GnuPG, Python 3.12+ and Node 22+.
These tools provide process isolation, a TLS fixture, verification and browser control.
Refresh pins before any live browsing. Download only after comparing signer and release.

```bash
set -euo pipefail
lab=$(mktemp -d)
python3 - "$lab" <<'PY'
import json, pathlib, subprocess, sys
p = json.loads(pathlib.Path("engine/baseline.json").read_text())
for url in [p["archive"], p["archive"] + ".asc", *(x["url"] for x in p["fixtures"].values())]:
    subprocess.run(["curl", "--proto", "=https", "--proto-redir", "=https", "-fsSL",
                    "-o", pathlib.Path(sys.argv[1]) / pathlib.Path(url).name, url], check=True)
PY
curl -fsSL --proto '=https' --proto-redir '=https' https://raw.githubusercontent.com/imputnet/helium-linux/main/pubkey.asc -o "$lab/key.asc"
python3 scripts/prepare-engine.py "$lab"
engine="$lab/verified/helium-0.23.4.1-x86_64_linux"
bash scripts/probe-engine.sh "$engine"
bash scripts/probe-engine.sh "$engine" "$lab/uBlock0_1.77.4-5.chromium.crx" "$lab/uBlock0_1.78.2.chromium.crx"
# Optional native window, HTTPS list and uninstall checks:
KB_XVFB="$(command -v Xvfb)" bash scripts/probe-engine.sh "$engine" "$lab/uBlock0_1.77.4-5.chromium.crx" "$lab/uBlock0_1.78.2.chromium.crx"
```

For the graphical run provide an executable Xvfb path, X11 utilities (`xdpyinfo`,
`xkbcomp`), Mesa EGL, fontconfig, `certutil`, libX11 and libXtst. The host test used
the Arch `xorg-server-xvfb` 26.1.0-4 executable extracted from a signature-verified
package. Check the `subscription-` and `External blocker present` output lines;
without `KB_XVFB` the script runs headless. Never point it at a personal profile.

Exit zero means the smoke assertions completed. The stock run explicitly reports its
removal-policy failure. For release approval follow the [graphical protocol](proof.md):
peer review, live network evidence, Store lifecycle, scheduled list refresh, first
navigation, security services and a full engine upgrade remain outstanding.
