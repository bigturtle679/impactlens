import { posix } from 'node:path';
import { extensions } from '../../../shared/model.ts';
export function resolver(paths: string[]) {
  const known = new Set(paths),
    folded = new Map(paths.map((p) => [p.toLowerCase(), p]));
  return (source: string, name: string) => {
    const base = posix.join(posix.dirname(source), name);
    const stem = /\.tsx?$/.test(source) && base.endsWith('.js') ? base.slice(0, -3) : undefined;
    const candidates = [
      base,
      ...(stem ? [stem + '.ts', stem + '.tsx'] : []),
      ...extensions.map((e) => base + e),
      ...extensions.map((e) => posix.join(base, 'index' + e)),
    ];
    const [target, ...others] = candidates.filter((p) => known.has(p));
    const mismatch = !target && candidates.map((p) => folded.get(p.toLowerCase())).find(Boolean);
    return { target, others, mismatch };
  };
}
