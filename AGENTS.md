# kb-browser handoff

Start with [the task list](docs/roadmap.md), [Linux observations](docs/engine/linux-results.md)
and [M1 acceptance procedure](docs/engine/proof.md). Keep `graph/tasks.json` authoritative.
When changing tasks, record evidence, update the roadmap and these handoff notes,
then run `python3 scripts/validate.py --write`, `python3 scripts/validate.py` and
`python3 -B -m unittest discover -s scripts`. Keep `graphify-out/` local.

## Current work · 2026-12-26

- M1: `build` done, `pin` awaiting independent review. `Ready: none` is expected.
  Keep M2–M4 (Linux Views window, keyboard commands and Ctrl+T palette) behind `gate`.
- Use [the builder](docs/engine/linux-build.md). The working binary is
  `helium-linux/build/control/out/Default/chrome` outside the repo. `build/src`
  is the failed full vendor series. Patch 0001 belongs only to that experiment.
  The candidate uses the vendor MV2 patch and project patch 0002. Recheck the
  listener assumptions on every uBO change, including independent CRX updates.
- Run `bash scripts/probe-engine.sh "$vendor/build/control/out/Default" --candidate`
  headless and with `KB_XVFB` set to an Xvfb executable. Keep strict server counts;
  never wait for the blocker before issuing the restart navigation.
- Next: refresh stable and signer evidence, obtain peer review and finish isolation
  checks. Retry the Store on a disposable graphical host alongside a stock browser
  control. Consent failed in the restricted lab; cause unknown. Keep full uBO enabled
  for qualification. No personal profiles, account sign-in or TLS/sandbox exceptions.
- Verify security services, privacy endpoints, Store permissions and updates,
  unattended list refresh and actual engine upgrade before recommending use.
  No paid runners or system package changes. Limit local compilation to four jobs.
