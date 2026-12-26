import unittest

from validate import load, validate


class Contracts(unittest.TestCase):
    def test_bad_inputs(self):
        for mutation in (
            lambda c, t, r: c.append(c[0]),
            lambda c, t, r: t.append(t[0]),
            lambda c, t, r: t[-1].update(dependencies=["ghost"]),
            lambda c, t, r: t[-1].update(dependencies=[t[-1]["id"]]),
            lambda c, t, r: t[-1].update(acceptance=[" "]),
            lambda c, t, r: t[-1].update(components=["ghost"]),
            lambda c, t, r: c[-1].update(requirements=["BAD"]),
            lambda c, t, r: r["edges"][0].update(target="ghost"),
        ):
            data = load()
            with self.subTest(line=mutation.__code__.co_firstlineno):
                mutation(*data[:3])
                with self.assertRaises(ValueError):
                    validate(*data)

    def test_readiness_with_bidirectional_runtime(self):
        c, t, r, req = load()
        for task in t:
            task["status"] = "done" if task["id"] in {"design", "pin", "build", "isolation"} else "pending"
        self.assertEqual(set(validate(c, t, r, req)), {"store", "block"})
