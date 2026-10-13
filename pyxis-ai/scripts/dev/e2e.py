"""Runs Playwright against a disposable Postgres, a seeded API and Vite, then verifies the generated contracts."""
import os
import secrets
import signal
import subprocess
import time
import uuid

from env import API_DLL, LOCAL, ROOT, VITE, local_environment
from services import free_port, start_detached, wait_for_url

POSTGRES_IMAGE = 'postgres:18.4'
CONTAINER_PREFIX = 'pyxis-e2e-'
WORK = LOCAL / 'e2e'


def start_database(name, secret):
    """Starts a throwaway container on a random loopback port; the password never reaches the command line."""
    env_file = WORK / 'postgres.env'
    env_file.write_text(f'POSTGRES_USER=pyxis\nPOSTGRES_DB=pyxis\nPOSTGRES_PASSWORD={secret}\n')
    env_file.chmod(0o600)
    try:
        subprocess.run(
            ['docker', 'run', '--rm', '-d', '--name', name, '--env-file', str(env_file), '-p', '127.0.0.1::5432', POSTGRES_IMAGE],
            check=True, capture_output=True)
    finally:
        env_file.unlink(missing_ok=True)
    binding = subprocess.check_output(['docker', 'port', name, '5432'], text=True).strip()
    for _ in range(60):
        if subprocess.run(['docker', 'exec', name, 'pg_isready', '-U', 'pyxis'], capture_output=True).returncode == 0:
            break
        time.sleep(0.5)
    return int(binding.rsplit(':', 1)[1])


def stop_process(child):
    if child.poll() is not None:
        return
    os.killpg(child.pid, signal.SIGTERM)
    try:
        child.wait(timeout=10)
    except subprocess.TimeoutExpired:
        os.killpg(child.pid, signal.SIGKILL)
        child.wait()


def require_ready(url):
    if not wait_for_url(url):
        raise RuntimeError(f'E2E service did not become ready: {url}')


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    WORK.chmod(0o700)
    container = CONTAINER_PREFIX + uuid.uuid4().hex[:12]
    secret = secrets.token_hex(24)
    children = []
    try:
        database_port = start_database(container, secret)
        api_port = free_port()
        web_port = free_port()
        api_url = f'http://127.0.0.1:{api_port}'
        web_url = f'http://127.0.0.1:{web_port}'
        env = local_environment()
        env.update({
            'ConnectionStrings__Pyxis': f'Host=127.0.0.1;Port={database_port};Database=pyxis;Username=pyxis;Password={secret}',
            'ASPNETCORE_ENVIRONMENT': 'Development',
            'Auth__EnableDevelopment': 'true',
            'ASPNETCORE_URLS': api_url,
            'Logging__LogLevel__Default': 'Warning',
            'PYXIS_E2E_BASE_URL': web_url,
            'PYXIS_PROXY_TARGET': api_url,
        })
        subprocess.run(['dotnet', str(API_DLL), '--seed'], cwd=ROOT / 'apps/api', env=env, check=True, capture_output=True)
        vite = ['node', str(VITE), '--host', '127.0.0.1', '--port', str(web_port), '--strictPort']
        children.append(start_detached(['dotnet', str(API_DLL)], ROOT / 'apps/api', env, WORK / 'api.log'))
        children.append(start_detached(vite, ROOT / 'apps/web', env, WORK / 'web.log'))
        require_ready(f'{api_url}/api/health')
        require_ready(web_url)
        subprocess.run(['npm', 'run', 'e2e', '--workspace', 'apps/web'], cwd=ROOT, env=env, check=True)
        subprocess.run(
            ['python3', 'scripts/dev/generate_contracts.py', '--check', '--url', f'{api_url}/openapi/v1.json'], cwd=ROOT, check=True)
    finally:
        for child in children:
            stop_process(child)
        subprocess.run(['docker', 'rm', '-f', container], capture_output=True)


if __name__ == '__main__':
    main()
