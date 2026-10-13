"""Repository root and the local environment shared by every development script."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / '.local'
API_DLL = ROOT / 'apps/api/bin/Release/net10.0/Pyxis.Api.dll'
VITE = ROOT / 'node_modules/vite/bin/vite.js'
SOLUTION = 'PYXIS.slnx'


def local_environment(root: Path = ROOT):
    """The process environment overlaid with the ignored .env file, whose values win."""
    environment = dict(os.environ)
    path = root / '.env'
    if path.exists():
        for line in path.read_text().splitlines():
            if line.strip() and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1)
                environment[key.strip()] = value.strip()
    return environment
