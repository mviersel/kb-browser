# Delivery order

[Tasks](../graph/tasks.json) are authoritative. IDs are local to each graph.
`dependencies` lists direct prerequisites. A pending task is ready iff all its
prerequisites are done. Active and blocked tasks never appear in ready output.
P0 is feasibility-critical; P1 remains mandatory for desktop release.
Run `python3 scripts/validate.py` for the live frontier. Mark done only with evidence.

| Stage | Tasks in dependency order | Exit |
|---|---|---|
| M0 Design | `design` | Reviewable source package. No product approval implied. |
| M1 Qualification | (`pin` and `build`) → `isolation` → (`store` and `block`) → `gate` | Reviewer accepts a maintained, secure, updateable distribution |
| M2 Native window | `window` | Native navigation and independent tabs with focus recovery |
| M3 Interaction | `registry` → `modes` | Shared actions and editable-safe bindings |
| M4 Palette | `match` → `choose` | Search tabs, commands, URLs and web; preserve tab count on switch |
| M5 Page | `hints` | Built-in gestures, visual selection and site passthrough |
| M6 State | `profiles` → `providers` | Isolated persistent state and richer local search |
| M7 Extensions | `manage` → `bundle` | Production controls and removable default blocker |
| M8 Release | `desktop` | Native CI and signed upgrades across all three targets |

M5 and M6 can proceed concurrently after `choose`. M7 joins `profiles` and `hints`;
M8 waits for `providers` and `bundle`. M1 must pass before UI work.

## Proposed first version: v0.1 Linux developer preview

The current checkout provides a reproducible engine experiment. There is no
kb-browser executable yet. Keep the first preview small enough to test one complete
browsing workflow after M1 approval. Target M2–M4 on Linux x86-64:

1. Launch a native window using a dedicated test profile. Open two pages, switch
   tabs, navigate back and forward, reload and close a tab by keyboard or pointer.
2. Press Ctrl+T to search tabs, commands, URLs and web searches. Matching a partial
   title and choosing an existing tab must leave the tab count unchanged. Escape
   restores focus. Opening a URL or submitting a search requires confirmation.
3. Use the same command handlers from menus and bindings. Preserve typing and IME
   input in editable fields. Keep native permission prompts visible and accessible.

The preview still requires the M1 extension and security evidence. Retain the
engine's native extension controls and require one working, removable full uBO
installation. Test the actual preview package again before sharing it.

Defer built-in hints and visual selection to M5, richer persistence and search
providers to M6, custom extension management to M7 and cross-platform release
qualification to M8. Do not recommend the preview for daily browsing.

## M1 task list · 2026-12-26

- [x] `build`: compile and launch the Linux Chromium research candidate with one removable full uBO.
- [ ] `pin` (active): peer-check [pins](../engine/baseline.json), signer and [Linux evidence](engine/linux-results.md).
- [ ] `isolation`: finish the [live proof](engine/proof.md) on a disposable graphical host, including endpoint and download protection checks.
- [ ] `store` (blocked): resolve the signed-out consent error, then qualify two MV3 extensions through installation, permission changes and updates.
- [ ] `block`: extend the passing restart and manual list tests to fresh-install traffic, scheduled refresh, independent package updates and an engine upgrade.
- [ ] `gate`: record reviewer decision before starting `window`.
