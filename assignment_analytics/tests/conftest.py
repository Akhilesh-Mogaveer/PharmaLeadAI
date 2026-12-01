"""Pytest configuration ensuring member4_assignment_analytics is aliased to assignment_analytics."""

import os
import sys

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import member4_assignment_analytics  # noqa: F401

