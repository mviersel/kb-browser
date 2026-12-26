# Engine and release operations (proposed)

## Build boundary

See the [Linux M1 builder](linux-build.md) for the derived source check and candidate build.

Maintain a lock manifest per platform with exact Chromium tag/commit and DEPS,
Helium and Ungoogled revisions, uBO archive hash, toolchain and SDK versions,
GN args, build image digest, patches in order and output hashes. Import one compatible
series; do not apply Ungoogled twice. Keep pristine upstream, imported fixes with
origin/license and local patches in separate layers. Every delta needs an owner,
reason, regression test and removal condition.

Start from [Chromium Linux instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/linux/build_instructions.md)
on a dedicated builder with reviewed depot_tools, dependencies and ample disk/RAM.
Example upstream control build, **not** a Helium recipe:

```sh
fetch --nohooks chromium
cd src
git checkout --detach "$CHROMIUM_COMMIT"
gclient sync -D --revision "src@$CHROMIUM_COMMIT" --nohooks
gclient runhooks
gn gen out/kb --args='is_debug=false symbol_level=1'
autoninja -C out/kb chrome
```

Use only a disposable clean builder. For the derived build reproduce the pinned
[platform packaging](https://github.com/imputnet/helium-linux) and its source preparation
first; capture substitutions, generated resources, fork-specific flags and signatures.
Add local patches after vendor preparation before GN generation. In CI verify source
hashes, check then apply each patch without fuzz in sequence, fail on drift, compare
effective flags, compile and run [gate tests](proof.md). The exact derived recipe
and reproducibility across two clean builders are M1 work.

Cache objects by full input key. Publish signed, immutable test packages with symbols,
resources, locales, helper processes, sandbox setup and provenance. Developers can
run integration tests against matching packages and pure unit tests separately.
Views changes still need GN/Ninja relinking; a prebuilt executable cannot load arbitrary
new chrome. Use incremental targets locally and full clean builders before release.

## Security roll

Monitor upstream advisories daily. Assign an engine maintainer to triage same day,
compare downstream lag, rebase or drop obsolete patches, audit conflicts and rerun
isolation, Store, uBO and migration tests on each OS. Target critical fixes within
48 hours; escalate misses publicly, suspend unsafe distribution and prioritize fixes.
Never downgrade to a vulnerable engine. If MV2 internals disappear, estimate the
request interception, background lifetime and permissions delta independently. Pause
release and reopen ADR-004 if safety or full blocking cannot be maintained.

Use signed, expiring release metadata with monotonic versions, target OS/architecture,
length and digest; pin root trust with offline recovery and reviewed key rotation.
Verify again at installation, stage atomically, retain a safe recovery version and
test interrupted upgrades. Refuse expired, mismatched and rollback packages.
Keep CI signing isolated from pull requests. Produce SBOM, source bundle, notices
and test attestations. Plan signed Linux repositories, macOS hardened signing and
notarization including helpers, and signed Windows installer and binaries.

## License review before import

Repository LICENSE contains GPLv3. Chromium and CEF have BSD-style terms with separate
third-party obligations; inspect actual [Chromium licenses](https://chromium.googlesource.com/chromium/src/+/main/LICENSE)
and [CEF notices](https://github.com/chromiumembedded/cef/blob/master/LICENSE.txt).
Ungoogled patches include BSD terms, Helium patches and uBO carry GPLv3 obligations.
Ardia distinguishes Apache-2.0 original code from GPL distribution and patches.
GPUI advertises Apache-2.0; check pinned workspace exceptions and Rust transitive
licenses. Qt requires module-specific LGPL/GPL or commercial assessment; Electron
has MIT plus bundled notices. These are screening assumptions, not legal clearance.
Reference interaction projects are design inputs only. Review exact file licenses,
corresponding source and build scripts, relinking obligations where applicable,
trademarks, codecs, DRM, filter-list redistribution and Store/service terms before shipping.
