# Linux M1 builder

**Research only.** This produces a candidate engine for the gate, with upstream
branding, not a kb-browser release. It is not approved for general browsing.

## Cheap check

[Linux engine checks](../../.github/workflows/engine-checks.yml) uses a standard
Ubuntu runner for PRs and pushes to main. Manual dispatch can also verify the
downloaded package hashes and signature. No build artifacts or caches are uploaded.
The workflow does not compile Chromium. Check the logged `df` output before
considering larger experiments on the hosted image.

GitHub lists [14 GB of disk](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
and a [six-hour execution limit](https://docs.github.com/en/actions/reference/limits)
per standard hosted job. Chromium [requests at least 100 GB free](https://chromium.googlesource.com/chromium/src/+/main/docs/linux/build_instructions.md).
Helium's [workflow](https://github.com/imputnet/helium-linux/blob/d55d89c9b21acbdddcf142ea32abcda4f83201dd/.github/workflows/build-steps.yml)
can split work across jobs and transfer intermediate files. Its
[0.23.4.1 run](https://github.com/imputnet/helium-linux/actions/runs/50260316440)
used `depot-ubuntu-latest-64` for compilation. This is not evidence that a clean
build fits the free GitHub-hosted environment. Never expose a persistent personal
runner to untrusted public PRs.

Use a fresh directory on a disposable Linux x86-64 builder. Git, Bash, curl,
Python 3, GNU patch and coreutils are needed. From the project root:

```bash
set -euo pipefail
: "${WORK:?Set WORK to an empty builder workspace outside the repository}"
vendor="$WORK/helium-linux"
git clone --branch 0.23.4.1 --depth 1 https://github.com/imputnet/helium-linux.git "$vendor"
git -C "$vendor" submodule update --init --depth 1 helium-chromium
bash scripts/build-linux.sh check "$vendor"
```

The script checks both Git revisions, clean trees and Chromium version against
[baseline.json](../../engine/baseline.json). It downloads one upstream source file,
replays the matching vendor changes in order, applies the local patch and checks
the generated desktop Safe Browsing setting in a temporary directory.
This ran successfully on 2026-12-26. It does not check every translation unit.

## Full build — unexecuted

The source and dependency downloads are large and a clean Chromium build may
take many hours and hundreds of GB. Use a dedicated filesystem with capacity
monitoring, never a small tmpfs. The vendor [build image](https://github.com/imputnet/helium-linux/blob/d55d89c9b21acbdddcf142ea32abcda4f83201dd/docker/build.Dockerfile)
lists Debian dependencies. Review it and pin the resulting image before reuse.
Upstream's mutable Debian base, system packages and external downloads mean that
bit-for-bit reproduction is unproven. Check current security releases before use.

On the provisioned builder, with the verified external CRX from the
[fixture setup](linux-results.md):

```bash
KB_JOBS=4 bash scripts/build-linux.sh build "$vendor" "$lab/uBlock0_1.78.2.chromium.crx"
```

The build calls the pinned vendor source, patch, substitution, resource, GN and
autoninja functions. It inserts the local patch before substitution and requires
desktop Safe Browsing mode 1 before GN generation. Unrar stays excluded per
vendor licensing choices. The script refuses to reuse `build/`. Keep failed
workspaces for diagnosis. On success it stages the hash-checked test CRX and
descriptor under `build/src/out/Default/extensions/`. Use a separate package
review and signed updater before shipping.

The initial host had a 16 GiB tmpfs, no running Docker service and no prebuilt
Chromium checkout. A Python range request to the source mirror returned HTTP 403;
curl received HTTP 200 without honoring the small range. Verify the vendor
downloader on the builder; retain its integrity checks. No full download was run.

## Required evidence

Archive final GN arguments, compiler and source hashes, patch logs and build ID.
Verify sandbox, default single blocker before first navigation, uninstall persistence
across engine upgrade, and real malicious-site and download protection using
approved benign test fixtures. Mode 1 alone cannot verify endpoint behavior.
Run the [M1 matrix](proof.md) on the candidate. For an initial offline check:

```bash
bash scripts/probe-engine.sh "$vendor/build/src/out/Default" --candidate
```

This mode uses the compiled executable and its own read-only `extensions/` directory.
It checks the GN setting and package bytes and requires exactly one user-modifiable
full uBO, with no mandatory component. It does not substitute a package or disable a
duplicate. Set `KB_XVFB` as in the [graphical protocol](linux-results.md) to include
the list-refresh fixture. This does not prove first-navigation timing or live protection.
