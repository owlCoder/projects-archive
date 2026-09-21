# 001 — Monorepo and mutually compatible runtime

Quick Quiz uses Node 24 LTS, pnpm 12.5.1, TypeScript 5.9.3 and `typescript-eslint` 8.56.1. TypeScript 7.0.2 is stable but is outside the lint package's official `>=4.8.4 <6.0.0` peer range. TypeScript 5.9.3 is the newest stable compatible release, so the project deliberately chooses compatibility without peer overrides or warning suppression.
