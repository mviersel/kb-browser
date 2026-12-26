#!/usr/bin/env bash
set -euo pipefail
engine=${1:?Pass the verified extracted Helium directory}
root=$(cd "$(dirname "$0")/.." && pwd)
mounts=()
if [[ $# == 2 && $2 == --candidate ]]; then
  [[ -x "$engine/chrome" && -f "$engine/args.gn" ]] || { echo "Expected compiled output directory" >&2; exit 2; }
  grep -qx 'safe_browsing_mode = 1' "$engine/args.gn" || { echo "Desktop Safe Browsing setting missing" >&2; exit 2; }
  mounts=(--setenv KB_CANDIDATE 1)
elif [[ $# == 3 ]]; then
  [[ -d "$engine/extensions" ]] || { echo "Create an empty extensions/ mount point in the lab extract" >&2; exit 2; }
  mounts=(--ro-bind "$2" /old.crx --ro-bind "$3" /new.crx --tmpfs /opt/helium/extensions)
elif [[ $# != 1 ]]; then
  echo 'usage: probe-engine.sh ENGINE_DIR [OLD_CRX NEW_CRX | --candidate]' >&2
  exit 2
fi
if [[ -n ${KB_XVFB:-} ]]; then
  mounts+=(--ro-bind "$KB_XVFB" /Xvfb --ro-bind /etc/fonts /etc/fonts)
fi
fixture=$(mktemp -d)
trap 'rm -f "$fixture/hosts"; rmdir "$fixture"' EXIT
printf '127.0.0.1 localhost fixture.test lists.test\n' > "$fixture/hosts"
timeout 120 bwrap --die-with-parent --new-session --unshare-all --clearenv \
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
    if [ -x /Xvfb ]; then
      export DISPLAY=:90
      mkdir /tmp/.X11-unix
      export __EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/50_mesa.json
      /Xvfb "$DISPLAY" -nolisten tcp -screen 0 1280x900x24 &
      mkdir -p /tmp/.pki/nssdb /tmp/.local/share/icons/hicolor
      certutil -N -d sql:/tmp/.pki/nssdb --empty-password
      openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
        -config /dev/null -subj /CN=lists.test -addext subjectAltName=DNS:lists.test \
        -addext basicConstraints=critical,CA:TRUE \
        -keyout /tmp/listkey -out /tmp/listcert -days 1
      certutil -A -d sql:/tmp/.pki/nssdb -n fixture -t "C,," -i /tmp/listcert
      xdpyinfo >/dev/null
    fi
    exec /usr/bin/node /probe.mjs'
