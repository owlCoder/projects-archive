#!/usr/bin/env python3
import argparse
import os
import json
import re
from pathlib import Path
import shutil
import subprocess
import sys
from datetime import datetime, timezone

parser = argparse.ArgumentParser()
parser.add_argument('--base')
parser.add_argument('--uncommitted', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
cli = shutil.which('codex')
if not cli:
    sys.exit('Codex CLI is required for automatic AI review; install/sign in, then rerun the review.')
directory = root / '.local/reviews'
directory.mkdir(parents=True, exist_ok=True)
stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
report = directory / f'{stamp}.log'
model = os.environ.get('PYXIS_REVIEW_MODEL', 'gpt-5.5')
print(f'Review model: {model} (repo-scoped; global settings unchanged)', flush=True)
command = [cli, 'review', '-c', f'model="{model}"', '-c', f'review_model="{model}"', '-c', 'sandbox_mode="read-only"', '-c', 'approval_policy="never"', '-c', 'developer_instructions="Review changed code for correctness and root AGENTS.md requirements. The human user explicitly added R1-04 core, bulk import, server components and RMA plus a practical UI redesign; see docs/plans/R1-04-Implementation.md. This expansion overrides the original R1-04-out-of-scope note. The review sandbox is read-only: do not run builds, installs or other commands that write artifacts; read docs/testing/verification.md for executed test evidence. Do not read .env or .local/tapiz credentials. Report concrete actionable findings, and do not treat the existing tests as proof of correctness."']
command += ['--uncommitted'] if args.uncommitted else ['--base', args.base or 'origin/main']
env = {**os.environ, 'PYXIS_REVIEW_ACTIVE': '1'}
print(f'Running actual Codex review; report: {report}', flush=True)
with report.open('w') as stream:
    result = subprocess.run(command, cwd=root, env=env, stdout=stream, stderr=subprocess.STDOUT)
output = report.read_text()
final = output.rsplit('\ncodex\n', 1)[-1] if '\ncodex\n' in output else ''
findings = re.findall(r'\[P([0-3])\]', final)
summary = {'model': model, 'exitCode': result.returncode, 'report': str(report), 'priorities': sorted(set(findings)), 'completed': bool(final) and result.returncode == 0}
(directory / f'{stamp}.json').write_text(json.dumps(summary, indent=2) + '\n')
print(final[-18000:] if final else output[-6000:])
print('AI findings must be resolved before merge; this is not human approval.')
if result.returncode:
    sys.exit(result.returncode)
if not final:
    sys.exit('Review did not produce a final report; push blocked.')
if any(int(priority) <= 2 for priority in findings):
    sys.exit('Actionable P0/P1/P2 findings remain; push blocked. Inspect the review report.')
sys.exit(0)
