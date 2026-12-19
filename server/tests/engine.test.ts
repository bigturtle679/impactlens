import { it, expect } from 'vitest';
import { unpack, normalize } from '../src/analysis/archive.ts';
import { references } from '../src/analysis/parser.ts';
import { analyze } from '../src/analysis/analyze.ts';
import { resolver } from '../src/analysis/resolver.ts';
import { graph } from '../../shared/graph.ts';
import { zip } from './fixture.ts';
it.each(['../x', 'a/../b', 'C:\\win', '/root', '\\\\server', 'x\0y'])('rejects %s', (p) =>
  expect(() => normalize(p)).toThrow(),
);
it('normalizes paths', () => expect(normalize('a\\b//./c.ts')).toBe('a/b/c.ts'));
it('limits depth', () => expect(() => normalize('a/'.repeat(26) + 'x')).toThrow());
it('filters generated, binary and private content', async () => {
  const files = await unpack(
    zip({
      'demo/src/a.ts': '',
      'demo/node_modules/a.ts': '',
      'demo/a.min.js': '',
      'demo/a.d.ts': '',
      'demo/.env.js': '',
      'demo/test.js': '\0',
    }),
  );
  expect([...files.keys()]).toEqual(['src/a.ts']);
});
it('rejects duplicates', async () =>
  expect(unpack(zip({ 'a.ts': '', './a.ts': '' }))).rejects.toMatchObject({ status: 400 }));
it('limits individual files', async () =>
  expect(unpack(zip({ 'x.ts': 'a'.repeat(524289) }))).rejects.toMatchObject({ status: 413 }));
it('limits file count', async () =>
  expect(
    unpack(zip(Object.fromEntries(Array.from({ length: 301 }, (_, i) => [i + '.ts', ''])))),
  ).rejects.toMatchObject({ status: 413 }));
it('rejects corrupt contents', async () => {
  const data = zip({ 'x.ts': 'a' });
  data[data.indexOf(Buffer.from('PK\x01\x02')) + 16] ^= 1;
  await expect(unpack(data)).rejects.toMatchObject({ status: 400 });
});
it('rejects an empty repository', async () =>
  expect(unpack(zip({}))).rejects.toMatchObject({ status: 422 }));
it('extracts syntax with scope', () => {
  const code = `// require('ignored')
 "import x from 'ignored'";
 import type {T} from './t'; import './a'; import b from './b'
 export * from './z'; export {x} from './y'
 require('http');import('fs');function test(require){require('no')}`;
  expect(references('a.ts', code).map((r) => r.kind)).toEqual([
    'type-only',
    'side-effect',
    'static',
    're-export',
    're-export',
    'require',
    'dynamic',
  ]);
});
it('resolves exact, extension, index and js mapping', () => {
  const resolve = resolver(['x.js', 'x.ts', 'y/index.ts', 'z.tsx']);
  expect(resolve('a.ts', './x')).toMatchObject({ target: 'x.ts', others: ['x.js'] });
  expect(resolve('a.ts', './x.js').target).toBe('x.js');
  expect(resolve('a.ts', './y').target).toBe('y/index.ts');
  expect(resolve('a.ts', './z.js').target).toBe('z.tsx');
  expect(resolve('a.js', './z.js').target).toBeUndefined();
});
it('separates assets, builtins and packages', async () => {
  const a = await analyze(
    zip({ 'a.js': "import 'react';import 'react/jsx-runtime';import 'node:fs';import './a.css'" }),
  );
  expect(a.external[0]).toEqual({ name: 'react', count: 2, builtin: false });
  expect(a.statistics.externalPackages).toBe(1);
  expect(a.assets).toBe(1);
});
it('keeps mixed edges and excludes type-only by default', async () => {
  const a = await analyze(
    zip({
      'a.ts': "import type {T} from './b';import './b';import {type C} from './c'",
      'b.ts': '',
      'c.ts': '',
    }),
  );
  expect(a.edges[0]).toMatchObject({ occurrences: 2, kinds: ['type-only', 'side-effect'] });
  expect(a.statistics.internalEdges).toBe(1);
  expect(
    graph(
      a.files.map((f) => f.path),
      a.edges,
      true,
    ).edges.length,
  ).toBe(2);
});
it('retains partial results with diagnostics', async () => {
  const a = await analyze(
    zip({
      'a.ts': "import './B';import './b';import '@/x';import './missing';require(x);import(y)",
      'b.ts': '',
      'b.js': '',
      'error.ts': 'let =;',
    }),
  );
  expect(a.warnings.map((w) => w.code)).toEqual([
    'CASE',
    'AMBIGUOUS',
    'ALIAS',
    'MISSING',
    'COMPUTED',
    'COMPUTED',
    'PARSE',
  ]);
  expect(a.statistics.failedFiles).toBe(1);
});
it('reports total parse failure', async () =>
  expect(analyze(zip({ 'bad.ts': 'let =;' }))).rejects.toMatchObject({ status: 422 }));

it('resolves literal templates but never guesses interpolated module names', async () => {
  const result = await analyze(
    zip({
      'app.ts':
        'import(`./orders`); require(`./orders`); import(`./${page}`); require(`./${name}`)',
      'orders.ts': '',
    }),
  );
  expect(result.edges).toHaveLength(1);
  expect(result.edges[0]).toMatchObject({
    target: 'orders.ts',
    kinds: ['dynamic', 'require'],
    occurrences: 2,
  });
  expect(result.warnings.map((w) => w.code)).toEqual(['COMPUTED', 'COMPUTED']);
});

it('distinguishes TypeScript import assignments from local namespace aliases', async () => {
  const result = await analyze(
    zip({
      'app.ts':
        "import util = require('./util'); import type T = require('./types'); import Alias = Local.Member;",
      'util.ts': 'export = {};',
      'types.ts': 'export interface Item {}',
    }),
  );
  expect(result.edges.map((e) => [e.target, e.kinds])).toEqual([
    ['util.ts', ['require']],
    ['types.ts', ['type-only']],
  ]);
  expect(result.statistics.internalEdges).toBe(1);
  expect(result.warnings).toEqual([]);
});
