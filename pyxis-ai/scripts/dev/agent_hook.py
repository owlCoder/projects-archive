#!/usr/bin/env python3
import json
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
try:
    event = json.load(sys.stdin)
except (ValueError, EOFError):
    event = {}
if sys.argv[1] == 'session-start':
    print(json.dumps({'hookSpecificOutput': {'hookEventName': 'SessionStart', 'additionalContext':
        'PYXIS: read root AGENTS.md and the applicable story in docs/stories. '
        'Human-added R1-04 scope is in docs/plans/R1-04-Implementation.md. '
        'Repository skills are in .agents/skills. Run scripts/dev/check.py before claiming verification. '
        'Review evidence must identify an actual reviewer or remain pending.'}}))
elif os.getenv('PYXIS_REVIEW_ACTIVE') == '1' or event.get('stop_hook_active'):
    print('{}')
else:
    try:
        result = subprocess.run([sys.executable, 'scripts/dev/check.py', 'fast'], cwd=root,
                                capture_output=True, text=True, timeout=110)
    except subprocess.TimeoutExpired:
        print(json.dumps({'decision': 'block', 'reason': 'PYXIS fast checks exceeded 110 seconds. Run scripts/dev/check.py fast directly and report the result.'}))
        sys.exit(0)
    if result.returncode:
        print(json.dumps({'decision': 'block', 'reason':
            'PYXIS fast checks failed. Resolve the failure or report the concrete blocker.\n' +
            (result.stdout + result.stderr)[-6000:]}))
    else:
        print(json.dumps({'systemMessage': 'PYXIS fast checks passed; full DB/E2E checks and code review have separate evidence.'}))
