# Proposed architecture

Keep Chromium's full desktop browser process in charge of tabs, security UI and
extension contexts. First try a narrow downstream Views customization. A content-only
embedder would have to reconstruct much of that browser infrastructure.
See [evaluation](engine/evaluation.md) and [the integration gate](engine/proof.md).

## Ownership and seams

The [component graph](diagrams/components.md) describes proposed source dependencies
on interfaces. Modules initially share one browser build. Observers invert the flow
of notifications without reverse imports. The [runtime graph](diagrams/runtime.md)
shows representative contexts, not a process count or a promise of fixed process placement.

1. **Shell** owns native windows, accessible controls, menu and button bindings, focus
   restoration and transient palette state. Bootstrap reconciles extension provisioning
   before the first normal navigation. Keep native permission, certificate and download surfaces.
2. **Application** projects immutable tab snapshots from Chromium; never maintain two
   writable tab lists. Workspace membership references profile-local stable session keys.
   Chromium services own history, bookmarks, sessions, grants and extension state.
   Versioned preferences hold binding overrides, workspace metadata and removal choices.
   Use atomic migrations, reject invalid settings and keep a last-known-good copy.
3. **Interaction** owns input, registry, ranking and page gestures. Pure logic consumes
   values and produces intents; keep it independent of Views. No global mutable active tab.
4. **Chrome integration** resolves opaque handles on the UI sequence, checks profile,
   observes destruction and cancels outstanding work. Use C++ for internal browser APIs.
   Keep this narrow surface specific to Chromium.
5. **Desktop services** delegate native accelerators, IME, accessibility, key storage,
   signing and installer details to Chromium or small OS-specific targets. No Linux handles
   in application contracts.

## Concrete integration hypothesis

Retain Chrome's existing browser window and content container. Its native Views tree
hosts composited content; [WebView::SetWebContents](https://github.com/chromium/chromium/blob/main/ui/views/controls/webview/webview.h)
illustrates attachment. Avoid pixel capture, an extra renderer or reparenting a live view.
Use [TabStripModel](https://github.com/chromium/chromium/blob/main/chrome/browser/ui/tabs/tab_strip_model.h)
and [its observer](https://github.com/chromium/chromium/blob/main/chrome/browser/ui/tabs/tab_strip_model_observer.h)
for activation and closure; bind [WebContentsObserver](https://github.com/chromium/chromium/blob/main/content/public/browser/web_contents_observer.h)
for committed navigation and destruction. Route loads through Chrome navigation policy.
Resolve the owning Profile/BrowserContext for every request, including off-the-record contexts.
These names exist upstream; exact hooks, lifetime rules and GN targets require a pinned build.

No Rust FFI is required for this baseline. If profiling or test ergonomics justify Rust,
trial the pure matcher behind a versioned buffer interface with explicit allocator ownership,
bounded lengths, no unwinding across FFI and no native pointers outside the adapter.
A GPUI experiment would require an authenticated private channel with version negotiation,
surface ownership and input routing. Prove resize, DPI, GPU reset, popup anchoring, IME,
drag/drop, screen readers and crash isolation on Wayland/X11, Cocoa and Windows before switching.

## From input to action

`Command {id, label, aliases, allowed(context), handler, defaultBinding?}` is registered
once. For example `tab.activate(profile, tabId)` resolves a live tab again at execution.
Palette, shortcuts, menus and buttons call the same dispatcher. Future automation needs
explicit capabilities; it cannot synthesize trusted activation. Extension actions use
Chrome's normal invocation and host grants.

Trusted prompts and OS reservations take priority. Route shell focus before content.
Primary+T opens command mode; Escape pops the transient mode and restores valid focus.
Editable focus or IME composition cancels chords and enters insert; blur returns to normal
unless site passthrough is set. Normal maps scrolling/history and starts hints or visual
selection. Passthrough yields site keys except a documented, rebindable browser escape
and reserved safety controls. Provide a menu exit. Compile preset → user → site bindings
into mode-specific prefix tables; reject duplicate or ambiguous prefixes in one scope,
show shadowing across scopes, clear on timeout, focus loss or navigation. Never replay
partial chords into a new document.

## Palette contract

`query(text, profile, window, generation, limit, cancel) → batches<Result>` where
`Result = {provider, stableId, displayText, intent, features}`. Discard old generations;
freeze the selected ID during incremental merges. OpenTabs, Commands, URL and WebSearch
come first; add History, Bookmarks, Workspaces and Extensions through the same contract.
Parse aliases locally, encode query values, validate schemes through Chrome, and send
search text only on confirmation. Deduplicate identical intents, preferring a live tab
over an equivalent URL while retaining an explicit open-new action.

Rank exact/prefix/substring/subsequence tiers, then normalized alignment with word and
contiguous bonuses, recency decay, capped log frequency, workspace affinity and bounded
user provider weights. Break ties by stable ID. Restrict candidates before scoring,
cap long strings and benchmark top-k; no cross-profile learning.

## Repository growth

Keep design and scripts here. At M1 add `engine/` with pins, ordered patches and build
recipes; keep upstream checkouts and binaries outside Git. At M2 add `browser/` GN targets
for shell, application, interaction and Chrome bindings, `platform/` only for actual
OS code, `tests/` for fixtures and `.github/workflows/` for dedicated jobs. Add `crates/`
only with an approved Rust boundary. Co-locate unit tests with their owners.
