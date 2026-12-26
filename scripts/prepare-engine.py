"""Verify previously downloaded Linux lab assets and prepare an isolated test tree."""
import hashlib
import json
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def verify(path, digest):
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != digest:
        raise SystemExit(f"Unexpected digest for {path.name}: {actual}")
    print(path.name, actual)


def prepare(directory):
    pin = json.loads((ROOT / "engine/baseline.json").read_text())
    archive = directory / Path(pin["archive"]).name
    if archive.stat().st_size != pin["bytes"]:
        raise SystemExit("Unexpected engine archive size")
    verify(archive, pin["sha256"])
    for spec in pin["fixtures"].values():
        verify(directory / Path(spec["url"]).name, spec["sha256"])
    with tempfile.TemporaryDirectory() as home:
        gpg = ["gpg", "--homedir", home, "--batch", "--no-options"]
        subprocess.run([*gpg, "--import", directory / "key.asc"], check=True)
        keyring = Path(home) / "pinned.gpg"
        key = subprocess.check_output([*gpg, "--export", pin["signer"]])
        if not key:
            raise SystemExit("Pinned Helium signer absent")
        keyring.write_bytes(key)
        output = subprocess.check_output([
            "gpgv", "--homedir", home, "--keyring", keyring, "--status-fd", "1",
            str(archive) + ".asc", archive
        ], text=True)
        if not any(line.startswith("[GNUPG:] VALIDSIG ") and line.split()[-1] == pin["signer"]
                   for line in output.splitlines()):
            raise SystemExit("Unexpected signature identity")
        print(output)
    target = directory / "verified"
    target.mkdir(mode=0o700)
    with tarfile.open(archive) as source:
        source.extractall(target, filter="data")
    engine = target / archive.name.removesuffix(".tar.xz")
    (engine / "extensions").mkdir()
    print("Probe directory:", engine)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 scripts/prepare-engine.py DOWNLOAD_DIRECTORY")
    prepare(Path(sys.argv[1]).resolve())
