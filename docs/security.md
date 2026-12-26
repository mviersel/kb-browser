# Trust and abuse cases

Follow Chromium's [process model](https://www.chromium.org/developers/design-documents/multi-process-architecture/).
Keep sandboxing, site isolation, origin policy, network partitioning and trusted prompts.
The [runtime map](diagrams/runtime.md) shows logical channels. Actual sandbox types
vary by platform. Validate each. A compromised renderer can forge any renderer-side check.

* **Page interaction:** a built-in isolated-world agent enumerates visible eligible elements
  in its own frame, excluding privileged pages. Return bounded opaque IDs and clipped
  rectangles; browser chrome owns labels and keyboard selection. Bind each session to
  current profile, tab, frame, committed document and a fresh nonce. Invalidate on
  navigation, layout change, focus loss or timeout. Recheck target and visibility
  before activation. Use native input and navigation paths; never grant a synthetic
  user gesture. Restrict clipboard to explicit user actions and existing permissions.
  Cross-site frames get separate sessions; never expose their DOM to the parent.
  No arbitrary JS bridge, generic command RPC or renderer-supplied native handles.
* **Extensions:** use Chromium's own install prompts, origin grants, isolated worlds,
  revocation and private-mode opt-in. The browser verifies sender and current authority
  on every privileged request. No blanket component privileges for the blocker.
  Seed a reviewed full package once per fresh profile, retain stable identity and
  persist disabled/removed choices across upgrades. Do not fetch code from filter lists.
  Require trusted signed packages, ID continuity, anti-rollback and re-consent on expanded
  grants. Store traffic needs explicit endpoint disclosure; assess direct versus proxy
  privacy and verification. Keep list refresh separate from code updates; validate
  sources and size, keep last good data and test malformed updates.
* **Local data:** use Chromium credential services backed by OS keychain/DPAPI/Secret
  Service. Fail closed if secure storage is unavailable. Restrict profile permissions,
  avoid raw URLs and secrets in logs, isolate private data in memory and exclude it from
  session restore. Profile separation does not defend against a compromised OS account.
* **Navigation:** retain certificate checks, HSTS, malicious-site and download defenses.
  Review privacy patch removals for lost security services. Sanitize filenames, preserve
  quarantine, prompt for dangerous downloads, never auto-execute. Require a user gesture,
  scheme policy and confirmation naming the target app before external protocol launch.
  Do not pass URL text through a shell.
* **Distribution:** see [release controls](engine/maintenance.md). Treat a compromised
  mirror, CI job or extension publisher as separate threats. Test altered packages,
  replay and additional permissions. Require explicit security review for changes to
  sandbox flags, permissions, update endpoints and IPC.
