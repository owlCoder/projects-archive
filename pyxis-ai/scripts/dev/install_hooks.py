#!/usr/bin/env python3
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[2]
for hook in (root / '.githooks').iterdir():
    hook.chmod(0o755)
subprocess.run(['git', 'config', '--local', 'core.hooksPath', '.githooks'], cwd=root, check=True)
print('Local Git hooks installed: pre-commit tests, pre-push full checks and Codex review.')
print('Codex lifecycle hooks are defined in .codex/hooks.json; review and trust them with /hooks in Codex.')
