#!/usr/bin/env bash
# Linux x86-64 lab builder. Use an isolated, disposable, pinned helium-linux checkout.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
mode=${1:?usage: build-linux.sh check|build HELIUM_LINUX_DIR [UBO_CRX]}
vendor=$(realpath -e "${2:?missing helium-linux checkout}")
base=$vendor/helium-chromium
patchfile=$root/engine/patches/0001-skip-component-ubo.patch
pin() {
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])' \
    "$root/engine/baseline.json" "$1"
}
die() { echo "$*" >&2; exit 1; }
check_repo() {
  [[ $(git -C "$1" rev-parse HEAD) == "$2" ]] || die "Wrong revision: $1"
  [[ -z $(git -C "$1" status --porcelain --untracked-files=all) ]] || die "Dirty checkout: $1"
}
check_repo "$vendor" "$(pin helium_linux_commit)"
check_repo "$base" "$(pin helium_commit)"
[[ $(<"$base/chromium_version.txt") == "$(pin chromium)" ]] || die "Chromium pin mismatch"

# Helium supplies mode 0. Preserve unrar licensing choices; require desktop mode 1.
desktop_flags() {
  [[ $(grep -c '^safe_browsing_mode=0$' "$1") == 1 ]] || die "Review upstream Safe Browsing settings"
  sed -i 's/^safe_browsing_mode=0$/safe_browsing_mode=1/' "$1"
  [[ $(grep -c '^safe_browsing_mode=' "$1") == 1 ]] || die "Ambiguous Safe Browsing mode"
  grep -qx 'safe_browsing_mode=1' "$1" || die "Desktop Safe Browsing required"
}

if [[ $mode == check ]]; then
  # Apply just the affected translation unit in series order, without a Chromium checkout.
  work=$(mktemp -d "${TMPDIR:-/tmp}/kb-patch.XXXXXXXX")
  trap 'rm -rf -- "$work"' EXIT
  file=chrome/browser/extensions/component_loader.cc
  mkdir -p "$work/$(dirname "$file")"
  curl --proto '=https' -fsS "https://raw.githubusercontent.com/chromium/chromium/$(pin chromium_commit)/$file" \
    -o "$work/$file"
  while read -r entry _; do
    [[ -n $entry && $entry != \#* ]] || continue
    source_patch=$base/patches/$entry
    [[ -f $source_patch ]] || die "Missing series entry: $entry"
    if grep -Fqx "+++ b/$file" "$source_patch"; then
      echo "Checking $entry"
      git -C "$work" apply --include="$file" "$source_patch"
    fi
  done < "$base/patches/series"
  git -C "$work" apply "$patchfile"
  if grep -Eq '^[[:space:]]*AddUBlock\(' "$work/$file"; then
    die "Unexpected uBO component registration"
  fi
  grep -Fq 'AddExtstoreFixups();' "$work/$file" || die "Missing Store integration"
  cat "$base/flags.gn" "$vendor/flags.linux.gn" > "$work/args.gn"
  desktop_flags "$work/args.gn"
  echo "Component loader and desktop mode check passed; no compilation performed."
  exit 0
fi

[[ $mode == build && $# == 3 ]] || die "Expected build HELIUM_LINUX_DIR UBO_CRX"
[[ $(uname -sm) == 'Linux x86_64' && $EUID != 0 ]] || die "Use an unprivileged x86-64 Linux builder"
[[ ! -e $vendor/build && ! -L $vendor/build ]] || die "Use a fresh checkout; build directory already exists"
crx=$(realpath -e "$3")
stage_blocker() {
  python3 - "$root/engine/baseline.json" "$crx" "$1" <<'PY'
import hashlib, json, pathlib, sys
pin = json.loads(pathlib.Path(sys.argv[1]).read_text())
data = pathlib.Path(sys.argv[2]).read_bytes()
version = '1.78.2'
if hashlib.sha256(data).hexdigest() != pin['fixtures'][version]['sha256']:
    raise SystemExit('Wrong uBO fixture')
if sys.argv[3]:
    directory = pathlib.Path(sys.argv[3]) / 'extensions'
    directory.mkdir()
    (directory / 'ubo.crx').write_bytes(data)
    (directory / (pin['extension_id'] + '.json')).write_text(json.dumps({
        'external_crx': 'ubo.crx', 'external_version': version
    }))
PY
}
stage_blocker ''
export ARCH=x64
# Mirror the pinned local entrypoint without its output-directory cleanup.
source "$vendor/scripts/shared.sh"
setup_environment
fetch_sources false false
apply_patches
patch -d "$_src_dir" --batch --forward --fuzz=0 -p1 < "$patchfile"
apply_domsub
helium_substitution
helium_apply_translations
helium_version
helium_resources
fetch_pgo_profile false
write_gn_args
desktop_flags "$_out_dir/args.gn"
gn_gen
build -j "${KB_JOBS:-4}"
stage_blocker "$_out_dir"
echo "Lab output: $_out_dir. Verify actual protections and extension startup before use."
