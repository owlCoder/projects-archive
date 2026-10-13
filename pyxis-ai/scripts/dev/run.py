"""Starts, stops or reports the local stack: Compose Postgres, the API and the Vite dev server."""
import argparse
import json
import os
import signal
import subprocess
import time

from env import API_DLL, LOCAL, ROOT, VITE, local_environment
from services import port_in_use, start_detached, wait_for_url

API_PORT = 5031
WEB_PORT = 5173
API_HEALTH = f'http://127.0.0.1:{API_PORT}/api/health'
WEB_URL = f'http://127.0.0.1:{WEB_PORT}'
PROCESSES = LOCAL / 'processes.json'
STOP_POLLS = 40
STOP_POLL_INTERVAL = 0.1


def is_running(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False


def is_ours(entry):
    """True while the recorded process is alive. A recycled PID that now runs something else is never managed."""
    if not is_running(entry['pid']):
        return False
    command = subprocess.check_output(['ps', '-p', str(entry['pid']), '-o', 'command='], text=True)
    if entry['marker'] not in command:
        raise SystemExit('PID belongs to another process; refusing to manage it.')
    return True


def require_ready(url):
    if not wait_for_url(url):
        raise SystemExit(f'Service did not become ready: {url}; inspect .local logs.')


def stop_process_group(entry):
    """SIGTERM the group and wait briefly; SIGKILL only if the same process is still alive afterwards."""
    pid = entry['pid']
    os.killpg(pid, signal.SIGTERM)
    for _ in range(STOP_POLLS):
        if not is_running(pid):
            return
        time.sleep(STOP_POLL_INTERVAL)
    if is_ours(entry):
        os.killpg(pid, signal.SIGKILL)


def read_entries():
    return json.loads(PROCESSES.read_text()) if PROCESSES.exists() else []


def status(entries):
    print(json.dumps([{**entry, 'running': is_ours(entry)} for entry in entries], indent=2))


def stop(entries):
    for entry in reversed(entries):
        if is_ours(entry):
            stop_process_group(entry)
    PROCESSES.unlink(missing_ok=True)
    subprocess.run(['docker', 'compose', 'stop'], cwd=ROOT, check=True)
    print('PYXIS stopped; persistent database volume retained.')


def start(entries):
    if entries and all(is_ours(entry) for entry in entries):
        require_ready(API_HEALTH)
        print(f'PYXIS already running at http://localhost:{WEB_PORT}')
        return
    for port in (API_PORT, WEB_PORT):
        if port_in_use(port):
            raise SystemExit(f'Port {port} is in use; refusing to replace an unknown service.')
    subprocess.run(['python3', 'scripts/dev/setup.py'], cwd=ROOT, check=True)
    env = local_environment()
    env['Logging__LogLevel__Default'] = 'Warning'
    subprocess.run(['docker', 'compose', 'up', '-d', '--wait'], cwd=ROOT, env=env, check=True)
    if not (ROOT / 'node_modules').exists():
        subprocess.run(['npm', 'ci'], cwd=ROOT, check=True)
    subprocess.run(['dotnet', 'build', 'apps/api', '-c', 'Release', '--verbosity', 'quiet'], cwd=ROOT, check=True)
    subprocess.run(['dotnet', str(API_DLL), '--demo'], cwd=ROOT / 'apps/api', env=env, check=True)
    vite = ['node', str(VITE), '--host', '127.0.0.1', '--port', str(WEB_PORT), '--strictPort']
    services = [
        ('api', ['dotnet', str(API_DLL)], ROOT / 'apps/api', str(API_DLL)),
        ('web', vite, ROOT / 'apps/web', str(VITE)),
    ]
    started = []
    for name, command, cwd, marker in services:
        child = start_detached(command, cwd, env, LOCAL / f'{name}.log', mode='a')
        started.append({'name': name, 'pid': child.pid, 'marker': marker})
        # Recorded after each start so a failure halfway still leaves the running process stoppable.
        PROCESSES.write_text(json.dumps(started))
        PROCESSES.chmod(0o600)
    require_ready(API_HEALTH)
    require_ready(WEB_URL)
    print(f'PYXIS ready: http://localhost:{WEB_PORT} · API http://localhost:{API_PORT}/api/health')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['start', 'stop', 'status'])
    action = parser.parse_args().action
    LOCAL.mkdir(exist_ok=True)
    LOCAL.chmod(0o700)
    {'start': start, 'stop': stop, 'status': status}[action](read_entries())


if __name__ == '__main__':
    main()
