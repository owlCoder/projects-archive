"""Generates the TypeScript contract types and the OpenAPI snapshot from a running API, or checks they are current."""
import argparse
import json
import re
from urllib.request import urlopen

from env import ROOT

TYPES = ROOT / 'apps/web/src/shared/api/contracts.ts'
SNAPSHOT = ROOT / 'docs/contracts/openapi-v1.json'
DEFAULT_URL = 'http://127.0.0.1:5031/openapi/v1.json'
HEADER = '// Generated from the running API OpenAPI v1 document; do not edit manually.\n'


def type_name(value):
    return re.sub(r'\W', '_', value)


def convert(schema):
    """Maps one OpenAPI schema to a TypeScript type expression."""
    if '$ref' in schema:
        return type_name(schema['$ref'].split('/')[-1])
    if 'enum' in schema:
        return ' | '.join(json.dumps(value) for value in schema['enum'])
    for key in ('anyOf', 'oneOf'):
        if key in schema:
            return ' | '.join(convert(option) for option in schema[key])
    kind = schema.get('type')
    if isinstance(kind, list):
        return ' | '.join(dict.fromkeys(convert({**schema, 'type': single}) for single in kind))
    if kind in ('integer', 'number'):
        return 'number'
    if kind in ('string', 'boolean', 'null'):
        return kind
    if kind == 'array':
        return f'Array<{convert(schema.get("items", {}))}>'
    if kind == 'object' or 'properties' in schema:
        return convert_object(schema)
    return 'unknown'


def convert_object(schema):
    required = schema.get('required', [])
    fields = [
        f'{json.dumps(name)}{"" if name in required else "?"}: {convert(value)};'
        for name, value in schema.get('properties', {}).items()
    ]
    if schema.get('additionalProperties') not in (None, False):
        fields.append('[key: string]: unknown;')
    return '{ ' + ' '.join(fields) + ' }'


def render(document):
    schemas = document['components']['schemas']
    return HEADER + '\n'.join(f'export type {type_name(name)} = {convert(schema)};' for name, schema in sorted(schemas.items())) + '\n'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default=DEFAULT_URL)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    document = json.load(urlopen(args.url, timeout=15))
    text = render(document)
    if args.check:
        if TYPES.read_text() != text:
            raise SystemExit('OpenAPI client types are stale; regenerate them.')
        print('OpenAPI client types verified.')
        return
    TYPES.parent.mkdir(parents=True, exist_ok=True)
    TYPES.write_text(text)
    SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
    SNAPSHOT.write_text(json.dumps(document, indent=2, sort_keys=True) + '\n')
    print('OpenAPI client types and snapshot generated.')


if __name__ == '__main__':
    main()
