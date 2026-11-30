"""Compatibility alias package mapping member4_assignment_analytics to assignment_analytics."""

import sys
import types
import assignment_analytics

__path__ = list(assignment_analytics.__path__)
__file__ = assignment_analytics.__file__
__package__ = __name__

for _k, _v in assignment_analytics.__dict__.items():
    if not _k.startswith("__"):
        globals()[_k] = _v

if "member4_assignment_analytics" not in sys.modules:
    sys.modules["member4_assignment_analytics"] = sys.modules[__name__]
