from pathlib import Path
import json
import os
import secrets
import signal
import socket
import subprocess
import time
import uuid
from urllib.request import urlopen
from env import local_environment

root = Path(__file__).resolve().parents[2]
local = root / '.local/e2e'
local.mkdir(parents=True, exist_ok=True)
local.chmod(0o700)
name = 'pyxis-e2e-' + uuid.uuid4().hex[:12]
secret = secrets.token_hex(24)
env_file = local / 'postgres.env'
env_file.write_text(f'POSTGRES_USER=pyxis\nPOSTGRES_DB=pyxis\nPOSTGRES_PASSWORD={secret}\n')
env_file.chmod(0o600)
children = []


def free_port():
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        return listener.getsockname()[1]


def ready(url):
    for _ in range(60):
        try:
            with urlopen(url, timeout=2) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.5)
    raise RuntimeError(f'E2E service did not become ready: {url}')


try:
    subprocess.run(['docker', 'run', '--rm', '-d', '--name', name, '--env-file', str(env_file), '-p', '127.0.0.1::5432', 'postgres:18.4'], check=True, capture_output=True)
    binding = subprocess.check_output(['docker', 'port', name, '5432'], text=True).strip()
    pg_port = int(binding.rsplit(':', 1)[1])
    for _ in range(60):
        if subprocess.run(['docker', 'exec', name, 'pg_isready', '-U', 'pyxis'], capture_output=True).returncode == 0:
            break
        time.sleep(0.5)
    env = local_environment(root)
    api_port = free_port()
    web_port = free_port()
    env.update({'ConnectionStrings__Pyxis': f'Host=127.0.0.1;Port={pg_port};Database=pyxis;Username=pyxis;Password={secret}', 'ASPNETCORE_ENVIRONMENT': 'Development', 'Auth__EnableDevelopment': 'true', 'ASPNETCORE_URLS': f'http://127.0.0.1:{api_port}', 'Logging__LogLevel__Default': 'Warning', 'PYXIS_E2E_BASE_URL': f'http://127.0.0.1:{web_port}', 'PYXIS_PROXY_TARGET': f'http://127.0.0.1:{api_port}'})
    dll = str(root / 'apps/api/bin/Release/net10.0/Pyxis.Api.dll')
    subprocess.run(['dotnet', dll, '--seed'], cwd=root / 'apps/api', env=env, check=True, capture_output=True)
    for label, command, cwd in [('api', ['dotnet', dll], root / 'apps/api'), ('web', ['node', str(root / 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', str(web_port), '--strictPort'], root / 'apps/web')]:
        stream = (local / f'{label}.log').open('w')
        children.append(subprocess.Popen(command, cwd=cwd, env=env, stdout=stream, stderr=subprocess.STDOUT, start_new_session=True))
        stream.close()
    ready(f'http://127.0.0.1:{api_port}/api/health')
    ready(f'http://127.0.0.1:{web_port}')
    subprocess.run(['npm', 'run', 'e2e', '--workspace', 'apps/web'], cwd=root, env=env, check=True)
    subprocess.run(['python3', 'scripts/dev/generate_contracts.py', '--check', '--url', f'http://127.0.0.1:{api_port}/openapi/v1.json'], cwd=root, check=True)
finally:
    for child in children:
        if child.poll() is None:
            os.killpg(child.pid, signal.SIGTERM)
            try:
                child.wait(timeout=10)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.wait()
    subprocess.run(['docker', 'rm', '-f', name], capture_output=True)
    env_file.unlink(missing_ok=True)
