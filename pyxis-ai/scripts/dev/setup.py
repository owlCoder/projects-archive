"""Creates the ignored .env with a random database password; an existing file is never overwritten."""
import secrets

from env import ROOT

DB_PORT = 5438
API_URL = 'http://127.0.0.1:5031'


def main():
    env = ROOT / '.env'
    if not env.exists():
        password = secrets.token_hex(24)
        env.write_text('\n'.join([
            f'PYXIS_DB_PASSWORD={password}',
            f'ConnectionStrings__Pyxis=Host=127.0.0.1;Port={DB_PORT};Database=pyxis;Username=pyxis;Password={password}',
            'ASPNETCORE_ENVIRONMENT=Development',
            'Auth__EnableDevelopment=true',
            f'ASPNETCORE_URLS={API_URL}',
            '',
        ]))
        env.chmod(0o600)
    print('Local development configuration ready; existing .env preserved.')


if __name__ == '__main__':
    main()
