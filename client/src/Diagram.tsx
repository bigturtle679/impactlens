import { useState } from 'react';
import { FileCode2, Database, MousePointer2 } from 'lucide-react';
import { graph, impact } from '../../shared/graph.ts';

// A small teaching example, kept separate from uploaded snapshots.
const paths = ['orders.ts', 'refunds.ts', 'payment.ts', 'ledger.ts', 'db.ts'];
const links = [
  [0, 2],
  [1, 2],
  [2, 3],
  [2, 4],
];
const sample = graph(
  paths,
  links.map(([a, b]) => ({
    source: paths[a],
    target: paths[b],
    kinds: ['static'],
    occurrences: 1,
    lines: [],
  })),
);
const points = [
  [16, 25],
  [16, 75],
  [50, 50],
  [84, 25],
  [84, 75],
];
export function Diagram() {
  const [file, select] = useState(paths[2]);
  const report = impact(sample, file);
  const consumers = new Set(report.affected.map((x) => x.path));
  return (
    <div className="diagram" role="group" aria-label="Interactive five-file example">
      <div className="sketch">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {links.map(([a, b]) => {
            const [x, y] = points[a],
              [u, v] = points[b];
            const active = paths[b] === file || consumers.has(paths[b]);
            return (
              <path
                key={a + '-' + b}
                d={
                  'M' +
                  x +
                  ' ' +
                  y +
                  ' C' +
                  (x + 23) +
                  ' ' +
                  y +
                  ' ' +
                  (u - 23) +
                  ' ' +
                  v +
                  ' ' +
                  u +
                  ' ' +
                  v
                }
                vectorEffect="non-scaling-stroke"
                className={active ? 'flow' : ''}
              />
            );
          })}
        </svg>
        {paths.map((p, i) => (
          <button
            key={p}
            aria-pressed={file === p}
            className={consumers.has(p) ? 'consumer' : ''}
            style={{ left: points[i][0] + '%', top: points[i][1] + '%' }}
            onClick={() => select(p)}
          >
            {i === 4 ? <Database /> : <FileCode2 />}
            {p}
          </button>
        ))}
      </div>
      <div className="demoHint">
        <MousePointer2 />
        Select a file{' '}
        <span aria-live="polite">
          {report.total} affected · {report.score}/100 impact
        </span>
      </div>
    </div>
  );
}
