import { isBuiltin } from 'node:module';
import type { Edge, Warning, Source } from '../../../shared/model.ts';
import { limits } from '../../../shared/model.ts';
import { graph } from '../../../shared/graph.ts';
import { unpack } from './archive.ts';
import { references } from './parser.ts';
import { resolver } from './resolver.ts';
import { Problem, limit } from './error.ts';

export async function analyze(data: Buffer) {
  const sources = await unpack(data);
  const paths = [...sources.keys()],
    resolve = resolver(paths);
  const pairs = new Map<string, Edge>(),
    packages = new Map<string, number>();
  const files: Source[] = [],
    warnings: Warning[] = [];
  let assets = 0,
    unresolvedImports = 0,
    count = 0;
  for (const [filePath, content] of sources) {
    const source = content.toString();
    const file = {
      path: filePath,
      sizeBytes: content.length,
      lineCount: source.split('\n').length,
      failed: false,
    };
    files.push(file);
    let refs;
    try {
      refs = references(filePath, source);
    } catch (e) {
      if (e instanceof Problem) throw e;
      file.failed = true;
      warnings.push({ filePath, code: 'PARSE', message: 'Syntax could not be parsed.' });
      continue;
    }
    for (const { name, kind, line } of refs) {
      if (++count > 30000) limit('Repository exceeds 30,000 import occurrences.');
      function warn(code: string, message: string) {
        if (code !== 'AMBIGUOUS') unresolvedImports++;
        warnings.push({ filePath, code, line, message });
      }
      if (!name) {
        warn('COMPUTED', 'Import target is unknown.');
        continue;
      }
      if (/^(?:@\/|~|#|\/|[a-z]+:\/)/i.test(name)) {
        warn('ALIAS', 'Unsupported alias or absolute import.');
        continue;
      }
      if (!/^\.{1,2}(\/|$)/.test(name)) {
        const pkg = isBuiltin(name)
          ? name
          : name
              .split('/')
              .slice(0, name.startsWith('@') ? 2 : 1)
              .join('/');
        if (!/^(?:@[-\w.]+\/)?[-\w.:/]+$/.test(pkg)) {
          warn('UNKNOWN', 'Unsupported module name.');
          continue;
        }
        packages.set(pkg, (packages.get(pkg) ?? 0) + 1);
        continue;
      }
      const { target, others, mismatch } = resolve(filePath, name);
      if (!target) {
        if (/\.(css|scss|less|json|svg|png|webp|jpe?g|html|gif|woff2?|md|wasm)$/i.test(name)) {
          assets++;
          continue;
        }
        if (mismatch) warn('CASE', 'Check capitalisation against ' + mismatch);
        else warn('MISSING', 'Cannot resolve ' + name);
        continue;
      }
      if (others.length) warn('AMBIGUOUS', 'Using ' + target + ' over ' + others.join(', '));
      const key = filePath + '\0' + target;
      const edge: Edge = pairs.get(key) ?? {
        source: filePath,
        target,
        kinds: [],
        occurrences: 0,
        lines: [],
      };
      if (!edge.kinds.includes(kind)) edge.kinds.push(kind);
      edge.occurrences++;
      if (line) edge.lines.push(line);
      pairs.set(key, edge);
      if (pairs.size > limits.edges) limit('More than 10,000 dependency edges.');
    }
  }
  const edges = [...pairs.values()],
    runtime = graph(paths, edges);
  const external = [...packages].map(([name, count]) => ({
    name,
    count,
    builtin: isBuiltin(name),
  }));
  const failedFiles = files.filter((f) => f.failed).length;
  if (failedFiles === paths.length)
    throw new Problem(422, 'PARSE_FAILED', 'None of the supported files could be parsed.');
  return {
    files,
    edges,
    external,
    assets,
    warnings,
    circularGroups: runtime.groups,
    analyzerVersion: '1.0.0',
    status: warnings.length ? 'partial' : 'completed',
    statistics: {
      totalFiles: files.length,
      parsedFiles: files.length - failedFiles,
      failedFiles,
      internalEdges: runtime.edges.length,
      externalPackages: external.filter((p) => !p.builtin).length,
      unresolvedImports,
      circularGroups: runtime.groups.length,
    },
  };
}
