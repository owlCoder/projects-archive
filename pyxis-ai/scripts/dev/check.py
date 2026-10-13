from pathlib import Path
import argparse
from datetime import datetime, timezone
import json
import subprocess
from env import local_environment

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('scope', choices=['fast', 'full'])
args = parser.parse_args()
local = root / '.local/checks'
local.mkdir(parents=True, exist_ok=True)
started = datetime.now(timezone.utc)
results = []


def run(command):
    print('CHECK:', ' '.join(command), flush=True)
    result = subprocess.run(command, cwd=root, env=local_environment(root))
    results.append({'command': command, 'exitCode': result.returncode})
    (local / 'latest.json').write_text(json.dumps({'startedAt': started.isoformat(), 'scope': args.scope, 'results': results}, indent=2) + '\n')
    (local / f'latest-{args.scope}.json').write_text((local / 'latest.json').read_text())
    if result.returncode:
        raise SystemExit(result.returncode)


paths = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard'], cwd=root, text=True).splitlines()
for path in paths:
    if path.startswith('.local/') or (Path(path).name.startswith('.env') and Path(path).name != '.env.example') or path.endswith(('.pem', '.pfx', '.key')):
        raise SystemExit(f'Private local file would enter Git: {path}')
if args.scope == 'full':
    run(['npm', 'ci'])
    run(['dotnet', 'restore', 'PYXIS.slnx', '--locked-mode'])
run(['dotnet', 'format', 'PYXIS.slnx', '--verify-no-changes', '--no-restore', '--verbosity', 'quiet'])
if args.scope == 'full':
    run(['dotnet', 'build', 'PYXIS.slnx', '-c', 'Release', '--no-restore', '--verbosity', 'quiet'])
    run(['dotnet', 'test', 'PYXIS.slnx', '-c', 'Release', '--no-build', '--logger', 'trx', '--results-directory', '.local/test-results', '--verbosity', 'normal'])
else:
    for project in ('Domain', 'Application', 'Contracts', 'Architecture'):
        run(['dotnet', 'test', f'tests/Pyxis.{project}.Tests', '-c', 'Release', '--no-restore', '--verbosity', 'quiet'])
run(['npx', 'prettier', '--check', 'apps/web/src', 'apps/web/e2e'])
for script in ('lint', 'typecheck', 'test') + (('build',) if args.scope == 'full' else ()):
    run(['npm', 'run', script, '--workspace', 'apps/web'])
if args.scope == 'full':
    run(['npm', 'audit', '--omit=dev'])
    report = subprocess.run(['dotnet', 'list', 'PYXIS.slnx', 'package', '--vulnerable', '--include-transitive', '--format', 'json'], cwd=root, capture_output=True, text=True, check=True)
    data = json.loads(report.stdout)
    (local / 'nuget-advisories.json').write_text(json.dumps(data, indent=2))
    def vulnerable(node):
        if isinstance(node, dict):
            return any(key.lower() == 'vulnerabilities' and bool(value) or vulnerable(value) for key, value in node.items())
        if isinstance(node, list):
            return any(vulnerable(value) for value in node)
        return False
    if vulnerable(data):
        raise SystemExit('NuGet vulnerabilities detected; inspect .local/checks/nuget-advisories.json')
    run(['python3', 'scripts/dev/e2e.py'])
report = {'startedAt': started.isoformat(), 'completedAt': datetime.now(timezone.utc).isoformat(), 'scope': args.scope, 'success': True, 'results': results}
for name in ('latest.json', f'latest-{args.scope}.json'):
    (local / name).write_text(json.dumps(report, indent=2) + '\n')
print(f'All {args.scope} checks passed.', flush=True)
