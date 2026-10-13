from pathlib import Path
import argparse
import json
import os
import signal
import socket
import subprocess
import time
from urllib.request import urlopen
from env import local_environment

root = Path(__file__).resolve().parents[2]
local = root / '.local'
local.mkdir(exist_ok=True)
local.chmod(0o700)
pids = local / 'processes.json'
parser = argparse.ArgumentParser()
parser.add_argument('action', choices=['start', 'stop', 'status'])
args = parser.parse_args()


def running(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False


def owned(entry):
    if not running(entry['pid']):
        return False
    command = subprocess.check_output(['ps', '-p', str(entry['pid']), '-o', 'command='], text=True)
    if entry['marker'] not in command:
        raise SystemExit('PID belongs to another process; refusing to manage it.')
    return True


def wait_url(url):
    for _ in range(60):
        try:
            with urlopen(url, timeout=2) as response:
                if response.status == 200:
                    return
        except (OSError, TimeoutError):
            time.sleep(0.5)
    raise SystemExit(f'Service did not become ready: {url}; inspect .local logs.')


entries = json.loads(pids.read_text()) if pids.exists() else []
if args.action == 'status':
    print(json.dumps([{**entry, 'running': owned(entry)} for entry in entries], indent=2))
elif args.action == 'stop':
    for entry in reversed(entries):
        if owned(entry):
            os.killpg(entry['pid'], signal.SIGTERM)
            for _ in range(40):
                if not running(entry['pid']):
                    break
                time.sleep(0.1)
            if running(entry['pid']) and owned(entry):
                os.killpg(entry['pid'], signal.SIGKILL)
    pids.unlink(missing_ok=True)
    subprocess.run(['docker', 'compose', 'stop'], cwd=root, check=True)
    print('PYXIS stopped; persistent database volume retained.')
else:
    if entries and all(owned(entry) for entry in entries):
        wait_url('http://127.0.0.1:5031/api/health')
        print('PYXIS already running at http://localhost:5173')
        raise SystemExit(0)
    for port in (5031, 5173):
        with socket.socket() as probe:
            probe.settimeout(1)
            if probe.connect_ex(('127.0.0.1', port)) == 0:
                raise SystemExit(f'Port {port} is in use; refusing to replace an unknown service.')
    subprocess.run(['python3', 'scripts/dev/setup.py'], cwd=root, check=True)
    env = local_environment(root)
    env['Logging__LogLevel__Default'] = 'Warning'
    subprocess.run(['docker', 'compose', 'up', '-d', '--wait'], cwd=root, env=env, check=True)
    if not (root / 'node_modules').exists():
        subprocess.run(['npm', 'ci'], cwd=root, check=True)
    subprocess.run(['dotnet', 'build', 'apps/api', '-c', 'Release', '--verbosity', 'quiet'], cwd=root, check=True)
    dll = str(root / 'apps/api/bin/Release/net10.0/Pyxis.Api.dll')
    subprocess.run(['dotnet', dll, '--demo'], cwd=root / 'apps/api', env=env, check=True)
    commands = [('api', ['dotnet', dll], root / 'apps/api', dll), ('web', ['node', str(root / 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5173', '--strictPort'], root / 'apps/web', str(root / 'node_modules/vite/bin/vite.js'))]
    entries = []
    for name, command, cwd, marker in commands:
        log_path = local / f'{name}.log'
        with log_path.open('a') as log:
            log_path.chmod(0o600)
            child = subprocess.Popen(command, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
        entries.append({'name': name, 'pid': child.pid, 'marker': marker})
        pids.write_text(json.dumps(entries))
        pids.chmod(0o600)
    wait_url('http://127.0.0.1:5031/api/health')
    wait_url('http://127.0.0.1:5173')
    print('PYXIS ready: http://localhost:5173 · API http://localhost:5031/api/health')
