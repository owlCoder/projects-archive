from pathlib import Path
from urllib.request import urlopen
import argparse
import json
import re

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:5031/openapi/v1.json')
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
document = json.load(urlopen(args.url, timeout=15))
schemas = document['components']['schemas']


def name(value):
    return re.sub(r'\W', '_', value)


def convert(schema):
    if '$ref' in schema:
        return name(schema['$ref'].split('/')[-1])
    if 'enum' in schema:
        return ' | '.join(json.dumps(x) for x in schema['enum'])
    for key in ('anyOf', 'oneOf'):
        if key in schema:
            return ' | '.join(convert(s) for s in schema[key])
    kind = schema.get('type')
    if isinstance(kind, list):
        return ' | '.join(dict.fromkeys(convert({**schema, 'type': k}) for k in kind))
    if kind in ('integer', 'number'):
        return 'number'
    if kind in ('string', 'boolean', 'null'):
        return kind
    if kind == 'array':
        return f'Array<{convert(schema.get("items", {}))}>'
    if kind == 'object' or 'properties' in schema:
        required = schema.get('required', [])
        fields = [f'{json.dumps(k)}{"" if k in required else "?"}: {convert(v)};' for k, v in schema.get('properties', {}).items()]
        if schema.get('additionalProperties') not in (None, False):
            fields.append('[key: string]: unknown;')
        return '{ ' + ' '.join(fields) + ' }'
    return 'unknown'


text = '// Generated from the running API OpenAPI v1 document; do not edit manually.\n'
text += '\n'.join(f'export type {name(k)} = {convert(v)};' for k, v in sorted(schemas.items())) + '\n'
target = root / 'apps/web/src/shared/api/contracts.ts'
target.parent.mkdir(parents=True, exist_ok=True)
if args.check:
    if target.read_text() != text:
        raise SystemExit('OpenAPI client types are stale; regenerate them.')
else:
    target.write_text(text)
    snapshot = root / 'docs/contracts/openapi-v1.json'
    snapshot.parent.mkdir(parents=True, exist_ok=True)
    snapshot.write_text(json.dumps(document, indent=2, sort_keys=True) + '\n')
print('OpenAPI client types verified.' if args.check else 'OpenAPI client types and snapshot generated.')
