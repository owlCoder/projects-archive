#!/usr/bin/env python3
"""Points this clone at the versioned Git hooks in .githooks."""
import subprocess

from env import ROOT


def main():
    for hook in (ROOT / '.githooks').iterdir():
        hook.chmod(0o755)
    subprocess.run(['git', 'config', '--local', 'core.hooksPath', '.githooks'], cwd=ROOT, check=True)
    print('Local Git hooks installed: pre-commit tests, pre-push full checks and Codex review.')
    print('Codex lifecycle hooks are defined in .codex/hooks.json; review and trust them with /hooks in Codex.')


if __name__ == '__main__':
    main()
