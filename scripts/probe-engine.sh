#!/usr/bin/env bash
set -euo pipefail
engine=${1:?Pass the verified extracted Helium directory}
root=$(cd "$(dirname "$0")/.." && pwd)
mounts=()
if [[ $# == 3 ]]; then
  [[ -d "$engine/extensions" ]] || { echo "Create an empty extensions/ mount point in the lab extract" >&2; exit 2; }
  mounts=(--ro-bind "$2" /old.crx --ro-bind "$3" /new.crx --tmpfs /opt/helium/extensions)
elif [[ $# != 1 ]]; then
  echo 'usage: probe-engine.sh EXTRACTED_DIR [OLD_CRX NEW_CRX]' >&2
  exit 2
fi
fixture=$(mktemp -d)
trap 'rm -f "$fixture/hosts"; rmdir "$fixture"' EXIT
printf '127.0.0.1 localhost fixture.test\n' > "$fixture/hosts"
timeout 60 bwrap --die-with-parent --new-session --unshare-all --clearenv \
  --setenv PATH /usr/bin --setenv HOME /tmp --setenv LANG C.UTF-8 \
  --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib /lib64 \
  --dev /dev --proc /proc --tmpfs /tmp --tmpfs /dev/shm \
  --ro-bind "$fixture/hosts" /etc/hosts --ro-bind "$engine" /opt/helium \
  --ro-bind "$root/scripts/probe-engine.mjs" /probe.mjs \
  --ro-bind "$root/engine/baseline.json" /baseline.json "${mounts[@]}" \
  --chdir /tmp /bin/sh -ec '
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
      -config /dev/null -subj /CN=fixture.test -addext subjectAltName=DNS:fixture.test \
      -keyout /tmp/key -out /tmp/cert -days 1
    exec /usr/bin/node /probe.mjs'
