# Initial risk register

Qualitative exposure before mitigation. Owners are proposed responsibilities. Effort
estimates concern mitigation, not elapsed time. All risks remain open.

| Risk / evidence | Impact · likelihood | Owner / effort | Trigger and response |
|---|---|---|---|
| MV2 internals disappear despite [manifest changes](engine/evaluation.md) | Critical · high | Engine / high | Background or cancellation test fails: isolate change, review restoration cost, halt release if unsafe |
| Store eligibility or signing changes | High · high | Extensions / high | Installer or real update fails: compare direct and proxy integrity; reopen foundation |
| Component uBO cannot be removed or diverges from upstream | Critical · medium | Extensions / high | Removal or parity fails: qualify ordinary signed per-profile bundle |
| Privacy delta removes protections | Critical · medium | Security / high | Missing reputation checks, sandbox divergence or unverifiable download: drop delta, requalify |
| Chromium roll outruns builders | Critical · high | Release / high | Missed fix target: escalate, minimize patch series, suspend unsafe builds |
| Cross-frame hint spoofing or stale authority | Critical · medium | Interaction / medium | Frame replacement activates wrong target: cancel sessions and block rollout |
| Private result or grant leak | Critical · medium | Application / medium | Cross-profile fixture fails: purge affected caches and fix service scoping |
| GPUI focus or compositor regression | High · high | Shell / high | IME, accessibility or GPU reset fails: keep Views |
| Signing, license or Store terms unresolved | High · medium | Release / medium | Missing source, rights or trusted key: block redistribution pending review |
| Native build cost slows contributors | Medium · high | Build / medium | Track clean and incremental timings; publish matched artifacts and isolate pure tests |

Review against [M1](engine/proof.md) evidence before choosing the base, then at every
security release. The initial tree contained only LICENSE; there was no implementation
to audit for regressions.
