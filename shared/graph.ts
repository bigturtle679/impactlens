import type { Edge, Group } from './model.ts';

type Links = Map<string, Set<string>>;
export function graph(paths: string[], edges: Edge[], includeTypes = false) {
  const sorted = [...paths].sort();
  const empty = () => new Map(sorted.map((p) => [p, new Set<string>()]));
  const dependencies = empty(),
    dependents = empty();
  const active = edges.filter((e) => includeTypes || e.kinds.some((k) => k !== 'type-only'));
  for (const { source, target } of active) {
    dependencies.get(source)!.add(target);
    dependents.get(target)!.add(source);
  }
  // Fix traversal order even when imports occur in a different order.
  for (const links of [dependencies, dependents])
    for (const [p, set] of links) links.set(p, new Set([...set].sort()));
  const groups = cycles(dependencies);
  const circular = new Set(groups.flatMap((g) => g.files));
  return { dependencies, dependents, groups, circular, edges: active };
}
export type Graph = ReturnType<typeof graph>;

// A component is a set of mutually reachable nodes. Find a concrete closed walk inside it.
function example(start: string, members: Set<string>, links: Links) {
  const seen = new Set<string>();
  function visit(v: string): string[] | undefined {
    seen.add(v);
    for (const w of links.get(v)!) {
      if (w === start && (v !== start || members.size === 1)) return [v, start];
      if (members.has(w) && !seen.has(w)) {
        const rest = visit(w);
        if (rest) return [v, ...rest];
      }
    }
  }
  return visit(start)!;
}

function cycles(links: Links) {
  const index = new Map<string, number>(),
    low = new Map<string, number>();
  const stack: string[] = [],
    active = new Set<string>(),
    groups: Group[] = [];
  function visit(v: string) {
    index.set(v, index.size);
    low.set(v, index.get(v)!);
    stack.push(v);
    active.add(v);
    for (const w of links.get(v)!) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (active.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) !== index.get(v)) return;
    const files: string[] = [];
    do {
      const w = stack.pop()!;
      active.delete(w);
      files.push(w);
    } while (files.at(-1) !== v);
    if (files.length > 1 || links.get(v)!.has(v)) {
      groups.push({
        id: 'group-' + (groups.length + 1),
        files,
        cyclePath: example(v, new Set(files), links),
      });
    }
  }
  for (const p of links.keys()) if (!index.has(p)) visit(p);
  return groups;
}

export function impact(g: Graph, file: string) {
  const parent = new Map<string, string>(),
    queue = [file],
    distance = new Map([[file, 0]]);
  let direct = 0;
  for (const current of queue) {
    for (const next of g.dependents.get(current)!) {
      if (distance.has(next)) continue;
      if (current === file) direct++;
      parent.set(next, current);
      distance.set(next, distance.get(current)! + 1);
      queue.push(next);
    }
  }
  const total = queue.length - 1,
    n = Math.max(1, g.dependencies.size - 1);
  const factors = [(40 * direct) / n, (45 * total) / n, g.circular.has(file) ? 15 : 0];
  const score = Math.min(100, Math.round(factors.reduce((a, b) => a + b, 0)));
  const classification =
    score >= 70 ? 'Critical' : score >= 40 ? 'High' : score >= 20 ? 'Moderate' : 'Low';
  const affected = queue.slice(1).map((path) => ({ path, distance: distance.get(path)! }));
  function pathTo(p: string) {
    const path = [p];
    while (parent.has(p)) {
      p = parent.get(p)!;
      path.push(p);
    }
    return path;
  }
  return {
    file,
    direct,
    indirect: total - direct,
    total,
    percentage: (100 * total) / n,
    maximumDistance: distance.get(queue.at(-1)!)!,
    factors,
    score,
    classification,
    affected,
    pathTo,
  };
}
export function ranked(g: Graph) {
  return [...g.dependencies.keys()]
    .map((path) => {
      const { score, direct } = impact(g, path);
      return { path, score, direct };
    })
    .sort((a, b) => b.score - a.score || b.direct - a.direct);
}
