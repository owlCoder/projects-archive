"""Runs the given command from the repository root with the local .env applied."""
import subprocess
import sys

from env import ROOT, local_environment

if __name__ == '__main__':
    try:
        sys.exit(subprocess.run(sys.argv[1:], cwd=ROOT, env=local_environment()).returncode)
    except KeyboardInterrupt:
        sys.exit(130)
