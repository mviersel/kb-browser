# Architecture decisions

Accepted = project constraint. Proposed = requires evidence and review. Rejected =
excluded under current requirements. Superseded = replaced by a linked newer record;
none yet. Preserve decision history. See [source evidence](../engine/evaluation.md).

## ADR-001 · Chromium foundation — Accepted

**Context / requirements:** WEB, SAFE and EXT require Blink, V8, isolation and real
browser services. **Alternatives:** a complete Chromium distribution supplies those
services at significant build cost; a content embedder offers UI freedom but moves
extension infrastructure into our scope. Other engines fail WEB.

**Decision and rationale:** retain the desktop Chromium browser layer to minimize
security and compatibility divergence. **Consequences:** budget for frequent upstream
rolls and internal C++ changes. **Open:** which downstream series passes M1?

## ADR-002 · Integration — Proposed

**Context / requirements:** EXT and BLOCK need functioning Store and legacy APIs.
**Alternatives:** Helium offers the strongest patch evidence but inherits proxy and
component assumptions. Ungoogled needs more provisioning work. Direct upstream gives
control at higher cost. CEF reduces initial build work until a custom fork is needed.

**Proposal and rationale:** use Helium as a comparison baseline. Its full patch series
failed desktop Safe Browsing configuration. Test the [narrower Chromium build](../engine/linux-build.md)
with the MV2 patch and ordinary CRX provisioning. **Consequences:** requalify Store,
privacy defaults and security services on this candidate independently.
**Open:** will direct signed updates and user removal work without weakening checks?

## ADR-003 · Native UI — Proposed

**Context / requirements:** DESK, KEY and UX need low-latency input and native prompts.
**Alternatives:** Views keeps existing focus and compositor integration but ties changes
to engine builds. Rust/GPUI improves standalone iteration but introduces a pre-1.0 API
and an unproven host bridge. Qt's package loader lacks sufficient evidence.

**Proposal and rationale:** start in Views to keep M2 small; defer GPUI until measured
benefits justify the [surface experiment](../architecture.md). **Consequences:** use
C++ initially and isolate pure ranking. **Open:** what is the measured edit/build/test time?

## ADR-004 · Extension compatibility — Accepted policy, proposed mechanism

**Context / requirements:** BLOCK, EXT and PATCH require full uBO and current security
fixes. **Alternatives:** component packaging simplifies seeding but risks excess privilege;
per-profile installation supports removal but requires a trusted updater. Lite and frozen
Chromium are rejected because each violates a mandatory requirement.

**Decision and rationale:** require full blocking on maintained Chromium. Trial a signed
per-profile default with independent updates. **Consequences:** budget for MV2 regression
testing at every roll and stop release on incompatibility. **Open:** fork parity, supported
signer, filter licensing and sustainable API maintenance?

## ADR-005 · Engine maintenance — Proposed

**Context / requirements:** PATCH and SAFE require prompt, traceable releases.
**Alternatives:** opaque vendor binaries save time but limit audit and customization;
every developer building everything maximizes visibility at high iteration cost.

**Proposal and rationale:** dedicated pinned builders and signed reusable artifacts
make provenance reviewable. **Consequences:** maintain patch ownership, storage and
security response rotation. **Open:** who operates signing, and can builders meet the
[roll target](../engine/maintenance.md)?

## ADR-006 · Desktop boundaries — Accepted

**Context / requirements:** DESK and UX cover three native platforms.
**Alternatives:** Linux-specific shortcuts ship faster but entangle window assumptions;
a universal toolkit shim duplicates Chromium abstractions.

**Decision and rationale:** reuse Chromium services, isolate residual OS calls and map
semantic accelerators at the edge. **Consequences:** native CI and accessibility tests
on all targets. **Open:** minimum OS versions and supported Linux package formats?

## ADR-007 · Commands and bindings — Accepted

**Context / requirements:** UX, PAL, PAGE and KEY require equivalent actions across
surfaces. **Alternatives:** widget-local handlers are quick but drift; a global event bus
is flexible but obscures authorization.

**Decision and rationale:** typed registry plus focus-aware mode router centralizes
context checks and makes traces testable. **Consequences:** stable identifiers become
configuration contracts. **Open:** final preset conflicts and chord timeout defaults?

## ADR-008 · Trust boundaries — Accepted

**Context / requirements:** SAFE and PRIV assume hostile pages and compromised renderers.
**Alternatives:** a generic page bridge simplifies scripting at excessive privilege;
browser-only DOM inspection lacks reliable frame-local information.

**Decision and rationale:** keep authority in the browser and allow only bounded,
document-scoped interaction messages. **Consequences:** cancel on lifecycle transitions,
test stale targets and maintain IPC review. **Open:** can native activation preserve
gesture semantics across out-of-process frames and accessibility tools?
