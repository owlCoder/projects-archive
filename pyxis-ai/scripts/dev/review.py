#!/usr/bin/env python3
"""Runs the Codex CLI reviewer over the change set and fails when it reports P0–P2 findings or does not finish."""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone

from env import LOCAL, ROOT

REPORTS = LOCAL / 'reviews'
DEFAULT_MODEL = 'gpt-5.5'
BLOCKING_PRIORITY = 2
FINAL_MARKER = '\ncodex\n'
INSTRUCTIONS = (
    'Review changed code for correctness and root AGENTS.md requirements. '
    'R1-04 (lifecycle, bulk import, server components, RMA) is in scope; see docs/plans/R1-04-Implementation.md. '
    'The review sandbox is read-only: do not run builds, installs or other commands that write artifacts; '
    'read docs/testing/verification.md for executed test evidence. Do not read .env or .local/tapiz credentials. '
    'Report concrete actionable findings, and do not treat the existing tests as proof of correctness.')


def review_command(cli, model, args):
    settings = {
        'model': model,
        'review_model': model,
        'sandbox_mode': 'read-only',
        'approval_policy': 'never',
        'developer_instructions': INSTRUCTIONS,
    }
    command = [cli, 'review']
    for key, value in settings.items():
        command += ['-c', f'{key}="{value}"']
    return command + (['--uncommitted'] if args.uncommitted else ['--base', args.base or 'origin/main'])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base')
    parser.add_argument('--uncommitted', action='store_true')
    args = parser.parse_args()
    cli = shutil.which('codex')
    if not cli:
        sys.exit('Codex CLI is required for automatic AI review; install/sign in, then rerun the review.')
    REPORTS.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    report = REPORTS / f'{stamp}.log'
    model = os.environ.get('PYXIS_REVIEW_MODEL', DEFAULT_MODEL)
    print(f'Review model: {model} (repo-scoped; global settings unchanged)', flush=True)
    print(f'Running actual Codex review; report: {report}', flush=True)
    with report.open('w') as stream:
        # The marker stops the Codex stop hook from re-running the checks inside the review session.
        result = subprocess.run(
            review_command(cli, model, args), cwd=ROOT, env={**os.environ, 'PYXIS_REVIEW_ACTIVE': '1'},
            stdout=stream, stderr=subprocess.STDOUT)
    output = report.read_text()
    final = output.rsplit(FINAL_MARKER, 1)[-1] if FINAL_MARKER in output else ''
    priorities = re.findall(r'\[P([0-3])\]', final)
    summary = {
        'model': model,
        'exitCode': result.returncode,
        'report': str(report),
        'priorities': sorted(set(priorities)),
        'completed': bool(final) and result.returncode == 0,
    }
    (REPORTS / f'{stamp}.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(final[-18000:] if final else output[-6000:])
    print('AI findings must be resolved before merge; this is not human approval.')
    if result.returncode:
        sys.exit(result.returncode)
    if not final:
        sys.exit('Review did not produce a final report; push blocked.')
    if any(int(priority) <= BLOCKING_PRIORITY for priority in priorities):
        sys.exit('Actionable P0/P1/P2 findings remain; push blocked. Inspect the review report.')


if __name__ == '__main__':
    main()
