#!/usr/bin/env python3
"""Codex lifecycle hooks: session-start adds repository context, stop blocks while the fast checks fail."""
import json
import os
import subprocess
import sys

from env import ROOT

CHECK_TIMEOUT_SECONDS = 110
OUTPUT_TAIL = 6000
SESSION_CONTEXT = (
    'PYXIS: read root AGENTS.md and the applicable story in docs/stories. '
    'R1-04 scope is in docs/plans/R1-04-Implementation.md. '
    'Repository skills are in .agents/skills. Run scripts/dev/check.py before claiming verification. '
    'Review evidence must identify an actual reviewer or remain pending.')


def read_event():
    try:
        return json.load(sys.stdin)
    except (ValueError, EOFError):
        return {}


def session_start():
    return {'hookSpecificOutput': {'hookEventName': 'SessionStart', 'additionalContext': SESSION_CONTEXT}}


def stop(event):
    # A review run or a stop hook that is already active must not start another round of checks.
    if os.getenv('PYXIS_REVIEW_ACTIVE') == '1' or event.get('stop_hook_active'):
        return {}
    try:
        result = subprocess.run(
            [sys.executable, 'scripts/dev/check.py', 'fast'], cwd=ROOT, capture_output=True, text=True, timeout=CHECK_TIMEOUT_SECONDS)
    except subprocess.TimeoutExpired:
        return {
            'decision': 'block',
            'reason': f'PYXIS fast checks exceeded {CHECK_TIMEOUT_SECONDS} seconds. Run scripts/dev/check.py fast directly and report the result.',
        }
    if result.returncode:
        return {
            'decision': 'block',
            'reason': 'PYXIS fast checks failed. Resolve the failure or report the concrete blocker.\n'
            + (result.stdout + result.stderr)[-OUTPUT_TAIL:],
        }
    return {'systemMessage': 'PYXIS fast checks passed; full DB/E2E checks and code review have separate evidence.'}


def main():
    event = read_event()
    print(json.dumps(session_start() if sys.argv[1] == 'session-start' else stop(event)))


if __name__ == '__main__':
    main()
