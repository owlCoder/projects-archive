"""Helpers for starting local processes and waiting until they answer."""
import socket
import subprocess
import time
from urllib.request import urlopen

READY_ATTEMPTS = 60
READY_INTERVAL = 0.5


def free_port():
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        return listener.getsockname()[1]


def port_in_use(port):
    with socket.socket() as probe:
        probe.settimeout(1)
        return probe.connect_ex(('127.0.0.1', port)) == 0


def is_ready(url):
    try:
        with urlopen(url, timeout=2) as response:
            return response.status == 200
    except (OSError, TimeoutError):
        return False


def wait_for_url(url):
    """Returns whether the URL answered 200 within the readiness window."""
    for _ in range(READY_ATTEMPTS):
        if is_ready(url):
            return True
        time.sleep(READY_INTERVAL)
    return False


def start_detached(command, cwd, env, log_path, mode='w'):
    """Starts a process in its own session so it can be stopped as a group without touching the caller."""
    with log_path.open(mode) as log:
        log_path.chmod(0o600)
        return subprocess.Popen(
            command, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)

