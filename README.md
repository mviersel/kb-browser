# kb-browser

An independent keyboard-first desktop browser. **M1 engine research; no runnable kb-browser.**
See [Linux results](docs/engine/linux-results.md) for verified behavior and open gates.
Start with the [vision](docs/vision.md), [requirements](docs/requirements.md) and
[architecture](docs/architecture.md). Review the [candidate evidence](docs/engine/evaluation.md)
before running the [Linux feasibility gate](docs/engine/proof.md).

| Contract | Diagram |
|---|---|
| [Modules and compile dependencies](graph/components.json) | [Components](docs/diagrams/components.md) |
| [Work and acceptance criteria](graph/tasks.json) | [Implementation](docs/diagrams/tasks.md) |
| [Channels, privilege and guards](graph/runtime.json) | [Runtime](docs/diagrams/runtime.md) |

Use Python 3.9+ (standard library only):

```sh
python3 scripts/validate.py
python3 -B -m unittest discover -s scripts
```

Edit JSON first, regenerate diagrams with `python3 scripts/validate.py --write`, then rerun both checks.
Graphify's optional `graphify-out/` indexes actual code locally. It cannot infer planned modules
or certify task completion. Keep generated caches out of commits.

See the [roadmap](docs/roadmap.md), [decisions](docs/adr/README.md), [security model](docs/security.md),
[risks](docs/risks.md), [test plan](docs/testing.md) and [maintenance plan](docs/engine/maintenance.md).
The repository includes [GPLv3](LICENSE); dependency distribution requires separate review.
