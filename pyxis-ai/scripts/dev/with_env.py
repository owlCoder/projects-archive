from pathlib import Path
import subprocess
import sys
from env import local_environment

root = Path(__file__).resolve().parents[2]
try:
    sys.exit(subprocess.run(sys.argv[1:], cwd=root, env=local_environment(root)).returncode)
except KeyboardInterrupt:
    sys.exit(130)
