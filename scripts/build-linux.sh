#!/usr/bin/env bash
# Linux x86-64 lab builder. Use an isolated, disposable, pinned helium-linux checkout.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
mode=${1:?usage: build-linux.sh check|build|resume HELIUM_LINUX_DIR [UBO_CRX]}
vendor=$(realpath -e "${2:?missing helium-linux checkout}")
base=$vendor/helium-chromium
patches=("$base/patches/ungoogled-chromium/extensions-manifestv2.patch"
         "$root/engine/patches/0002-wait-for-blocker.patch")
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

grep -qx 'safe_browsing_mode = 1' "$root/engine/linux.gn" || die "Desktop Safe Browsing required"

if [[ $mode == check ]]; then
  # Apply the candidate's patch series without a full checkout.
  work=$(mktemp -d "${TMPDIR:-/tmp}/kb-patch.XXXXXXXX")
  trap 'rm -rf -- "$work"' EXIT
  commit=$(pin chromium_commit)
  while read -r file; do
    [[ $file =~ ^(chrome|extensions)/[a-zA-Z0-9_/]+\.(cc|h)$ ]] || die "Unexpected source path"
    mkdir -p "$work/$(dirname "$file")"
    curl --proto '=https' -fsS "https://raw.githubusercontent.com/chromium/chromium/$commit/$file" \
      -o "$work/$file"
  done < <(sed -n 's|^--- a/||p' "${patches[@]}" | sort -u)
  for patchfile in "${patches[@]}"; do
    patch -d "$work" --batch --forward --fuzz=0 -p1 < "$patchfile"
  done
  echo "MV2, blocker startup and desktop mode checks passed; no compilation performed."
  exit 0
fi

[[ ( $mode == build || $mode == resume ) && $# == 3 ]] || die "Expected build|resume HELIUM_LINUX_DIR UBO_CRX"
[[ $(uname -sm) == 'Linux x86_64' && $EUID != 0 ]] || die "Use an unprivileged x86-64 Linux builder"
[[ ! -L $vendor/build && ! -L $vendor/build/download_cache ]] || die "Unexpected symlink in build path"
src=$vendor/build/control
[[ ! -L $src ]] || die "Unexpected source symlink"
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
    descriptor = json.dumps({
        'external_crx': 'ubo.crx', 'external_version': version
    }).encode()
    files = {'ubo.crx': data, pin['extension_id'] + '.json': descriptor}
    if directory.exists():
        if directory.is_symlink() or set(p.name for p in directory.iterdir()) != set(files):
            raise SystemExit('Unexpected contents of extensions directory')
        for name, expected in files.items():
            path = directory / name
            if path.is_symlink() or path.read_bytes() != expected:
                raise SystemExit(f'Unexpected file: {name}')
    else:
        directory.mkdir()
        for name, content in files.items():
            (directory / name).write_bytes(content)
PY
}
stage_blocker ''
cache=$vendor/build/download_cache
if [[ $mode == build ]]; then
  [[ ! -e $src ]] || die "Use a fresh source directory; build/control already exists"
  mkdir -p "$cache"
  inputs=(-i "$base/downloads.ini" "$vendor/downloads.ini" -c "$cache")
  "$base/utils/downloads.py" retrieve "${inputs[@]}"
fi
python3 - "$root/engine/baseline.json" "$cache" <<'PY'
import hashlib, json, pathlib, sys
pin = json.loads(pathlib.Path(sys.argv[1]).read_text())
for name, expected in pin['source_sha256'].items():
    path = pathlib.Path(sys.argv[2]) / f"chromium-{pin['chromium']}-{name}.tar.zst"
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != expected:
            raise SystemExit(f'Unexpected source digest: {path.name}')
PY
if [[ $mode == build ]]; then
  "$base/utils/downloads.py" unpack "${inputs[@]}" "$src"
fi
for patchfile in "${patches[@]}"; do
  if [[ $mode == build ]]; then
    patch -d "$src" --batch --forward --fuzz=0 -p1 < "$patchfile"
  else
    patch -d "$src" --dry-run --force -R --fuzz=0 -p1 < "$patchfile"
  fi
done
cd "$src"
./buildtools/linux64/gn gen out/Default --fail-on-unused-args --args="$(cat "$root/engine/linux.gn")"
export SISO_PATH=$src/third_party/siso/cipd/siso
third_party/depot_tools/autoninja.py -C out/Default -j "${KB_JOBS:-4}" chrome
stage_blocker "$src/out/Default"
echo "Lab output: $src/out/Default. Verify actual protections and extension startup before use."
