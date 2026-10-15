"""The quality gate. `fast` is the pre-commit subset; `full` adds build, integration tests, advisories and E2E."""
import argparse
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from env import LOCAL, ROOT, SOLUTION, WEB_WORKSPACE, local_environment

REPORTS = LOCAL / 'checks'
UNIT_TEST_PROJECTS = ('Domain', 'Application', 'Contracts', 'Architecture')
PRIVATE_SUFFIXES = ('.pem', '.pfx', '.key')


class Gate:
    """Runs commands in order, stops at the first failure and records every result for later evidence."""

    def __init__(self, scope):
        self.scope = scope
        self.started = datetime.now(timezone.utc)
        self.results = []
        REPORTS.mkdir(parents=True, exist_ok=True)

    def run(self, *command):
        print('CHECK:', ' '.join(command), flush=True)
        result = subprocess.run(command, cwd=ROOT, env=local_environment())
        self.results.append({'command': list(command), 'exitCode': result.returncode})
        self.write_report({})
        if result.returncode:
            raise SystemExit(result.returncode)

    def write_report(self, outcome):
        report = {'startedAt': self.started.isoformat(), **outcome, 'scope': self.scope, 'results': self.results}
        for name in ('latest.json', f'latest-{self.scope}.json'):
            (REPORTS / name).write_text(json.dumps(report, indent=2) + '\n')

    def succeed(self):
        self.write_report({'completedAt': datetime.now(timezone.utc).isoformat(), 'success': True})
        print(f'All {self.scope} checks passed.', flush=True)


def refuse_private_files():
    """Fails before anything else if a secret or local-only file is tracked or about to be added."""
    paths = subprocess.check_output(
        ['git', 'ls-files', '--cached', '--others', '--exclude-standard'], cwd=ROOT, text=True).splitlines()
    for path in paths:
        name = Path(path).name
        is_env_file = name.startswith('.env') and name != '.env.example'
        if path.startswith('.local/') or is_env_file or path.endswith(PRIVATE_SUFFIXES):
            raise SystemExit(f'Private local file would enter Git: {path}')


def has_vulnerability(node):
    if isinstance(node, dict):
        return any(key.lower() == 'vulnerabilities' and bool(value) or has_vulnerability(value) for key, value in node.items())
    if isinstance(node, list):
        return any(has_vulnerability(value) for value in node)
    return False


def check_nuget_advisories():
    report = subprocess.run(
        ['dotnet', 'list', SOLUTION, 'package', '--vulnerable', '--include-transitive', '--format', 'json'],
        cwd=ROOT, capture_output=True, text=True, check=True)
    data = json.loads(report.stdout)
    (REPORTS / 'nuget-advisories.json').write_text(json.dumps(data, indent=2))
    if has_vulnerability(data):
        raise SystemExit('NuGet vulnerabilities detected; inspect .local/checks/nuget-advisories.json')


def check_dotnet(gate, full):
    if full:
        gate.run('dotnet', 'restore', SOLUTION, '--locked-mode')
    gate.run('dotnet', 'format', SOLUTION, '--verify-no-changes', '--no-restore', '--verbosity', 'quiet')
    if full:
        gate.run('dotnet', 'build', SOLUTION, '-c', 'Release', '--no-restore', '--verbosity', 'quiet')
        gate.run(
            'dotnet', 'test', SOLUTION, '-c', 'Release', '--no-build',
            '--logger', 'trx', '--results-directory', '.local/test-results', '--verbosity', 'normal')
    else:
        for project in UNIT_TEST_PROJECTS:
            gate.run('dotnet', 'test', f'tests/{project}.Tests', '-c', 'Release', '--no-restore', '--verbosity', 'quiet')


def check_web(gate, full):
    gate.run('npx', 'prettier', '--check', f'{WEB_WORKSPACE}/src', f'{WEB_WORKSPACE}/e2e')
    for script in ('lint', 'typecheck', 'test') + (('build',) if full else ()):
        gate.run('npm', 'run', script, '--workspace', WEB_WORKSPACE)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('scope', choices=['fast', 'full'])
    scope = parser.parse_args().scope
    full = scope == 'full'
    gate = Gate(scope)
    refuse_private_files()
    if full:
        gate.run('npm', 'ci')
    check_dotnet(gate, full)
    check_web(gate, full)
    if full:
        gate.run('npm', 'audit', '--omit=dev')
        check_nuget_advisories()
        gate.run('python3', 'scripts/dev/e2e.py')
    gate.succeed()


if __name__ == '__main__':
    main()
