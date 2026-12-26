# Test strategy

Graph checks and an [offline engine probe](engine/linux-results.md) exist today.
The full product checks below remain planned. Store version,
fixture revision, OS, flags, expected/actual result and logs for every gate.

| Scope / frequency | Fixture and observable assertion |
|---|---|
| Graph / every change | Validate references, coverage, DAGs, readiness and generated diagrams; mutation tests must reject broken contracts |
| Unit / every interaction change | Fake clock and tab IDs; replay chord timeout, focus loss and IME. Zero text interception in insert, site receives passthrough shortcuts. Golden `kbr` ranks “kb-browser” above “keyboard resources” by contiguous boundary quality or revise documented scoring before locking corpus |
| Component / every change | Fake slow provider completes after cancellation; no stale results. Menu, click and key emit one identical intent. Denied actions never reach Chrome |
| Browser / native CI | Primary+T opens once without creating a tab; choose live result, compare active ID and unchanged count. Test visible, hidden, occluded and nested targets, activation in place and new tab, find, copy and focus restoration |
| Engine / every pin | Run [isolation and navigation](engine/proof.md), crash a test renderer and confirm sibling tab responds. Restore a session after forced shutdown with no private entries |
| Extensions / every pin and packaged upgrade | Repeat M1 matrix. Archive Store IDs and versions, grant changes, list timestamps, logger and server request counts. Missing live update evidence remains pending |
| Security / every pin and boundary change | Reject malformed or stale IPC, disallowed protocols, invalid certificates, altered packages and rollback; locked credential storage must never fall back to plaintext |
| Desktop / release | Linux Wayland and X11, macOS and Windows clean install and signed upgrade. Exercise Cmd/Ctrl, AltGr, IME, high DPI, keyboard-only, pointer-only and accessibility paths |
| Performance / nightly | Fixed hardware and seeded 10k candidates, 100 warm queries after 10 warmups. Record median/p95 input-to-first-local-results, cold startup, idle RSS and incremental build time. Provisional p95 target 50 ms; investigate >10% regression vs same-host baseline |

Separate deterministic local fixtures from live Store probes. A network outage is
inconclusive. Require all mandatory evidence on the release candidate; never promote
from mock results alone.
