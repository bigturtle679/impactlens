import { it, expect } from 'vitest';
import { graph, impact, ranked } from '../../shared/graph.ts';
function build(pairs: string[], files = 'abcde') {
  return graph(
    [...files],
    pairs.map(([source, target]) => ({
      source,
      target,
      kinds: ['static'],
      lines: [1],
      occurrences: 1,
    })),
  );
}
const diamond = build(['ac', 'ab', 'bd', 'cd', 'de']);
it('preserves isolated nodes', () => expect(build([]).dependencies.size).toBe(5));
it('does not follow outgoing imports', () =>
  expect(impact(diamond, 'd').affected.map((x) => x.path)).toEqual(['b', 'c', 'a']));
it('chooses alphabetical shortest path', () =>
  expect(impact(diamond, 'd').pathTo('a')).toEqual(['a', 'b', 'd']));
it('prefers a direct path', () => expect(impact(build(['ab', 'bc', 'ac']), 'c').direct).toBe(2));
it('uses other files as denominator', () =>
  expect(impact(diamond, 'd')).toMatchObject({
    direct: 2,
    indirect: 1,
    total: 3,
    percentage: 75,
    maximumDistance: 2,
    score: 54,
    classification: 'High',
  }));
it('ranks by exposure', () => expect(ranked(diamond)[0].path).toBe('e'));
it('handles a lone file', () =>
  expect(impact(build([], 'a'), 'a')).toMatchObject({
    score: 0,
    percentage: 0,
    classification: 'Low',
  }));
it('counts a self edge as a group', () =>
  expect(build(['aa']).groups[0].cyclePath).toEqual(['a', 'a']));
it('never counts the selected file in cycles', () =>
  expect(impact(build(['ab', 'ba'], 'ab'), 'a')).toMatchObject({
    score: 100,
    total: 1,
    classification: 'Critical',
  }));
it('groups overlapping cycles and separates disconnected ones', () => {
  const g = build(['ab', 'bc', 'ca', 'cb', 'de', 'ed']);
  expect(g.groups.map((x) => x.files.length)).toEqual([3, 2]);
  for (const { cyclePath: p } of g.groups) {
    expect(p[0]).toBe(p.at(-1));
    p.slice(1).forEach((next, i) => expect(g.dependencies.get(p[i])!.has(next)).toBe(true));
  }
});
it('handles maximum depth', () => {
  const paths = Array.from({ length: 300 }, (_, i) => String.fromCharCode(i + 1000));
  expect(
    impact(
      build(
        paths.slice(1).map((p, i) => paths[i] + p),
        paths.join(''),
      ),
      paths.at(-1)!,
    ).maximumDistance,
  ).toBe(299);
});

it('keeps groups separate when a later cycle imports a completed component', () => {
  const g = build(['ab', 'ba', 'ca', 'cd', 'dc', 'cc'], 'abcd');
  expect(g.groups.map((group) => group.cyclePath)).toEqual([
    ['a', 'b', 'a'],
    ['c', 'd', 'c'],
  ]);
  expect(impact(g, 'a').pathTo('d')).toEqual(['d', 'c', 'a']);
  expect(impact(g, 'c').total).toBe(1);
});

it('breaks a shortest-path tie through a cycle without counting the selected file', () => {
  const g = build(['AD', 'DC', 'AB', 'BC', 'CB'], 'ABCD');
  const report = impact(g, 'C');
  expect(report).toMatchObject({ direct: 2, indirect: 1, total: 3 });
  expect(report.pathTo('A')).toEqual(['A', 'B', 'C']);
  expect(g.groups.map((group) => group.cyclePath)).toEqual([['B', 'C', 'B']]);
});
