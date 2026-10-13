from pathlib import Path
import secrets
root = Path(__file__).resolve().parents[2]
env = root / '.env'
if not env.exists():
    password = secrets.token_hex(24)
    env.write_text(f'PYXIS_DB_PASSWORD={password}\nConnectionStrings__Pyxis=Host=127.0.0.1;Port=5438;Database=pyxis;Username=pyxis;Password={password}\nASPNETCORE_ENVIRONMENT=Development\nAuth__EnableDevelopment=true\nASPNETCORE_URLS=http://127.0.0.1:5031\n')
    env.chmod(0o600)
print('Local development configuration ready; existing .env preserved.')
