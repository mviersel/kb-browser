# Delivery order

[Tasks](../graph/tasks.json) are authoritative. IDs are local to each graph.
`dependencies` lists direct prerequisites. A pending task is ready iff all its
prerequisites are done. Active and blocked tasks never appear in ready output.
P0 is feasibility-critical; P1 remains mandatory for desktop release.
Run `python3 scripts/validate.py` for the live frontier. Mark done only with evidence.

| Stage | Tasks in dependency order | Exit |
|---|---|---|
| M0 Design | `design` | Reviewable source package. No product approval implied. |
| M1 Qualification | `pin` → `isolation` → (`store` and `block`) → `gate` | Reviewer accepts a maintained, secure, updateable distribution |
| M2 Native window | `window` | Native navigation and independent tabs with focus recovery |
| M3 Interaction | `registry` → `modes` | Shared actions and editable-safe bindings |
| M4 Palette | `match` → `choose` | Search tabs, commands, URLs and web; preserve tab count on switch |
| M5 Page | `hints` | Built-in gestures, visual selection and site passthrough |
| M6 State | `profiles` → `providers` | Isolated persistent state and richer local search |
| M7 Extensions | `manage` → `bundle` | Production controls and removable default blocker |
| M8 Release | `desktop` | Native CI and signed upgrades across all three targets |

M5 and M6 can proceed concurrently after `choose`. M7 joins `profiles` and `hints`;
M8 waits for `providers` and `bundle`. M1 is deliberately serial before any UI work
except independent Store and blocker checks. Failure keeps `gate` open.

## Next change

1. Review [the proof](engine/proof.md); appoint a reviewer and prepare a disposable Linux host.
2. Record `engine/baseline.json` with current stable comparison, full upstream and
   downstream revisions, release URLs, byte size, independently established key
   fingerprint, verified digest and host details. Include redacted verification output.
3. After peer verification mark `pin` done and regenerate/check graphs. Run `isolation`
   before exposing this profile to untrusted sites. Store observations and blocker
   experiments must use separate disposable fixtures.
