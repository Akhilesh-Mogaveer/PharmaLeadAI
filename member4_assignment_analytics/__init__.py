"""Compatibility alias package mapping member4_assignment_analytics to assignment_analytics."""

import importlib
import sys
from importlib.abc import MetaPathFinder
from typing import Any, Optional, Sequence

import assignment_analytics

# Forward package metadata and attributes from canonical assignment_analytics
__doc__ = assignment_analytics.__doc__
__file__ = assignment_analytics.__file__
__path__ = list(assignment_analytics.__path__)
__package__ = __name__

for _k, _v in assignment_analytics.__dict__.items():
    if not _k.startswith("__"):
        globals()[_k] = _v


class _Member4AliasFinder(MetaPathFinder):
    """Dynamically routes any member4_assignment_analytics import to canonical assignment_analytics."""

    def find_spec(
        self,
        fullname: str,
        path: Optional[Sequence[str]] = None,
        target: Optional[Any] = None,
    ) -> Any:
        if fullname.startswith("member4_assignment_analytics."):
            canonical_name = "assignment_analytics" + fullname[len("member4_assignment_analytics") :]
            canonical_module = importlib.import_module(canonical_name)
            sys.modules[fullname] = canonical_module
            return canonical_module.__spec__
        return None


if not any(isinstance(f, _Member4AliasFinder) for f in sys.meta_path):
    sys.meta_path.insert(0, _Member4AliasFinder())

sys.modules["member4_assignment_analytics"] = sys.modules[__name__]

