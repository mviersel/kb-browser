# M1: Linux feasibility protocol — partially exercised

See [offline Linux results](linux-results.md) for headless and graphical observations.
The [derived build](linux-build.md) and live-network procedure remain outstanding.
Do not mix the test CRXs with a personal installation.

**Research only. Unsuitable for general browsing.** Use a disposable graphical Linux x86-64
VM with ordinary user privileges, working sandbox support and no personal data. No credentials,
remote debugging port, developer-mode workaround or security-disabling flags. Record host,
display stack, date, exact commands, hashes, expected/observed results and redacted logs
per check. Mark unavailable observations **unknown**; unknown blocks approval.

## 1. Pin before execution

No Helium, Chromium, GN or autoninja was found on the initial PATH. A signed tarball is
the smallest useful baseline. The [observed release](https://github.com/imputnet/helium-linux/releases/tag/0.23.4.1)
lists a 133,325,748-byte x86-64 archive and detached signature, Chromium 159.0.8154.112,
Helium revision e90dedf8. This differs from inspected HEAD. Compare against
[stable security releases](https://chromereleases.googleblog.com/) and review changes
since this snapshot. If superseded, select a patched release and refresh all pins before
network testing. Never use an obsolete release to make MV2 pass.

After review, use an empty private directory with Bash, curl, GnuPG and tar. Authenticate
the [maintainer key](https://github.com/imputnet/helium-linux#readme) via a second trusted
channel first. The fingerprint below came from the same repository as the download.

```bash
set -euo pipefail
umask 077
version=0.23.4.1
pkg="helium-${version}-x86_64_linux.tar.xz"
base="https://github.com/imputnet/helium-linux/releases/download/$version"
export GNUPGHOME="$(mktemp -d)"
curl --proto '=https' --proto-redir '=https' -fLsS https://raw.githubusercontent.com/imputnet/helium-linux/main/pubkey.asc -o key.asc
fpr=BE677C1989D35EAB2C5F26C9351601AD01D6378E
gpg --batch --import key.asc
gpg --batch --export "$fpr" > trusted.gpg
test -s trusted.gpg
for asset in "$pkg" "$pkg.asc"; do
  curl --proto '=https' --proto-redir '=https' -fLsS "$base/$asset" -o "$asset"
done
gpgv --keyring "$PWD/trusted.gpg" "$pkg.asc" "$pkg"
sha256sum "$pkg"
mkdir unpack
tar -tf "$pkg" > contents.txt
```

Inspect paths, links, expected launcher and helpers before extracting. Confirm the
launcher path from the archive (layout unverified); adjust it if necessary.

```bash
tar -xf "$pkg" -C unpack --no-same-owner
profile="$(mktemp -d)"
launcher="$PWD/unpack/helium-${version}-x86_64_linux/helium-wrapper"
test -x "$launcher"
"$launcher" --user-data-dir="$profile" --no-first-run about:blank
```

## 2. Evidence matrix

1. **Isolation first.** Record effective version and flags at `chrome://version` (or
   vendor equivalent). Inspect sandbox diagnostics, process internals and OS sandbox
   state. Require sandboxed renderers and active site isolation. Serve an iframe from
   a second site (e.g. `localhost` embedding `127.0.0.1`); confirm distinct renderer
   processes for cross-site documents and denied cross-origin DOM access. Stop on failure.
   Reject invalid TLS without bypass. Load a public interactive site and a local JS,
   storage, canvas and worker fixture; exercise navigation, restart and renderer recovery.
   Record idle, Store and list-refresh network destinations separately.
2. **Store.** Visit `https://chromewebstore.google.com/` without login. Pre-review two
   currently available MV3 listings, e.g. Dark Reader and a toolbar-only utility;
   verify actual manifest types and choose coverage for action, worker and content script.
   Record publisher, IDs, versions, package source, prompts and signatures. Cancel once,
   then install normally. Exercise popup, worker wake after idle and visible page change.
   Withhold then grant site access and revoke again. Restart; create profile B in the same
   user-data directory and verify no A grants or state. Observe a real signed version
   change and uninstall. A local fixture can test error handling but cannot prove Store updates.
3. **Blocker.** Inspect installed ID, source, full manifest, active background page and
   blocking permissions. Serve a page loading `/probe.js?case=1` with cache disabled
   and access logs. Subscribe to a controlled HTTPS test list initially containing only
   a header; establish a server hit. Publish `||<fixture-host>/probe.js$script` with the
   actual hostname, advance list version, refresh and verify new list contents. Reload
   with a fresh query: require a uBO logger match and zero server hits. Check cosmetic
   hiding and dashboard persistence separately. Disable and confirm a hit; re-enable
   and check blocking. Remove, restart, upgrade and check absence. Test a separately
   disabled profile and a fresh enabled one. Verify signed independent package update
   and rejection of altered packages. Record any component-only restrictions as failures.
4. **Decision.** Repeat on the proposed kb distribution, including an engine roll,
   with ordinary per-profile provisioning if the component fails. Archive differences
   against stock. A stock pass only qualifies a baseline. Require reviewer sign-off on
   all rows, integrity, privileges, privacy endpoints, licensing and patch cost before M2.
   If a row fails, isolate its patch and retest, compare a narrower foundation or pause.
   Do not substitute Lite or suppress prompts.
