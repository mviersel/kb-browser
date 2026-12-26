# Desktop requirements

Heading IDs are stable foreign keys. All sections are required for the daily-use target.
Milestones indicate first proof or delivery; see [tasks](../graph/tasks.json) for checks.

### WEB — Browsing (M1–2)
Current Chromium with Blink and V8, native multiprocess tabs, modern sites, navigation,
focus and recovery. Independent branding; no mandatory account.

### SAFE — Security (all gates)
Preserve sandbox and site isolation, TLS validation, permission prompts and secure storage.
Constrain renderer, extension, download and protocol requests per [policy](security.md).

### PRIV — Privacy (M1, M6)
Inventory outbound services, minimize Google traffic, disable unsolicited search suggestions,
telemetry and sync by default. Never mix private and regular results or persist private history.

### EXT — Extensions (M1, M7)
Reach Chrome Web Store; install, run, manage, update and remove regular MV3 packages.
Retain MV2 while supportable safely. Scope grants and actions to profiles and expose supported
actions as commands. Do not promise every proprietary API.

### BLOCK — Content blocking (M1, M7)
Bundle full uBlock Origin enabled on new profiles. Verify live blocking, configurable rules,
filter refresh, trusted independent code updates, persistent disable and removal. No Lite fallback.

### PATCH — Maintenance (M1 onward)
Track supported Chromium security releases, verify downstream patches and signed upgrades.
Never freeze an engine for compatibility.

### UX — Interaction (M2–4)
Every essential action has keyboard and pointer access through one context-aware registry.
Allow Standard, Keyboard-first and Vim binding presets independently of storage profiles.

### KEY — Input (M3–5)
Configurable normal, insert, hint, visual, command and passthrough modes, chords, conflicts,
automatic editable focus handling, escape and per-site opt-out.

### PAL — Palette (M4, M6–7)
Ctrl+T (Cmd+T on macOS) opens a provider search without allocating a tab. Rank tabs,
commands, URLs, searches, history, bookmarks, workspace switches, aliases and extension actions.

### PAGE — Built-in interaction (M5)
Scroll, find, traverse history, select and copy, manage focus, hint visible links and controls,
activate in place or open links in new tabs without an installed navigation extension.

### DATA — Persistence (M6)
Profile-scoped history, bookmarks, configuration, workspaces and crash-safe session restore.

### DESK — Distribution (M2, M8)
Linux first; native keyboard, accessibility, packaging and continuous tests on macOS and Windows too.
