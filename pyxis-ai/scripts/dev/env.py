import os
from pathlib import Path


def local_environment(root: Path):
    environment = dict(os.environ)
    path = root / '.env'
    if path.exists():
        for line in path.read_text().splitlines():
            if line.strip() and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1)
                environment[key.strip()] = value.strip()
    return environment
