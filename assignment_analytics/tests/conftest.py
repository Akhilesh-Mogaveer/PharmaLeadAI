"""Pytest configuration ensuring member4_assignment_analytics is aliased to assignment_analytics."""

import os
import sys
import types

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import assignment_analytics

if "member4_assignment_analytics" not in sys.modules:
    pkg = types.ModuleType("member4_assignment_analytics")
    pkg.__path__ = list(assignment_analytics.__path__)
    pkg.__file__ = assignment_analytics.__file__
    pkg.__package__ = "member4_assignment_analytics"
    for k, v in assignment_analytics.__dict__.items():
        setattr(pkg, k, v)
    sys.modules["member4_assignment_analytics"] = pkg
