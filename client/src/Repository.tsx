import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  Network,
  TriangleAlert,
  FileCode2,
  GitFork,
  Repeat2,
  Package,
  FileWarning,
} from 'lucide-react';
const Distribution = lazy(() => import('./Distribution'));
import { request, endpoint, date, base, fileUrl } from './api';
import { graph, impact, ranked, type Graph } from '../../shared/graph.ts';
import type { Analysis } from '../../shared/model.ts';
import { Score } from './Score';
import { MapView } from './MapView';
import './repository.css';
const Explorer = lazy(() => import('./Explorer'));
export type View = { a: Analysis; g: Graph; file: string; types: boolean };
export default function Repository({ view }: { view: string }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const q = useQuery({
    queryKey: ['analysis', id],
    queryFn: () => request<{ data: Analysis }>('/' + id),
  });
  const a = q.data?.data;
  const types =
    view !== '' &&
    (params.get('types') ?? (view === '/graph' ? localStorage.getItem('types') : null)) === '1';
  const g = useMemo(
    () =>
      a &&
      graph(
        a.files.map((f) => f.path),
        a.edges,
        types,
      ),
    [a, types],
  );
  const needsRanking = !view || !params.has('file');
  const ranking = useMemo(() => (g && needsRanking ? ranked(g) : []), [g, needsRanking]);
  if (q.isError)
    return (
      <section>
        <h3>Couldn’t open snapshot</h3>
        <p role="alert">{q.error.message}</p>
        <div className="actions">
          <button onClick={() => q.refetch()}>Retry</button>
          <Link to="/history">History</Link>
        </div>
      </section>
    );
  if (!a || !g) return <p role="status">Loading repository…</p>;
  const file = params.get('file') ?? ranking[0].path;
  if ((file && !g.dependencies.has(file)) || (!file && view === '/impact'))
    return <Link to={'/analyses/' + id}>File unavailable. Open repository →</Link>;
  const props = { a, g, file, types };
  return (
    <>
      <div className="row heading">
        <div>
          {view ? (
            <Link to={'/analyses/' + id}>
              <ArrowLeft />
              {a.repositoryName}
            </Link>
          ) : (
            <>
              <h1>{a.repositoryName}</h1>
              <em>
                Analysed {date(a.createdAt)} · {a.status} · Runtime imports
              </em>
            </>
          )}
        </div>
        <div className="actions">
          <a className="button" href={endpoint + '/' + id + '/export'}>
            <Download /> Export JSON
          </a>
          {view !== '/graph' && (
            <Link
              className="button primary"
              to={
                view || params.has('file')
                  ? fileUrl(a._id, 'graph', file, types)
                  : '/analyses/' + id + '/graph'
              }
            >
              <Network /> Open graph
            </Link>
          )}
        </div>
      </div>
      {a.warnings.length > 0 && (
        <div className="notice">
          <TriangleAlert className="inline mr-2" />
          {a.warnings.length} warning{a.warnings.length === 1 ? '' : 's'} · Potential impact may be
          understated.{' '}
          <Link
            className="inline"
            to={'/analyses/' + id + '#warnings'}
            onClick={() =>
              setTimeout(() => document.getElementById('warnings')?.scrollIntoView(), 100)
            }
          >
            Review warnings
          </Link>
        </div>
      )}
      {view === '/graph' ? (
        <Suspense fallback="Preparing graph…">
          <Explorer {...props} />
        </Suspense>
      ) : view === '/impact' ? (
        <Report {...props} />
      ) : (
        <Dashboard {...props} ranking={ranking} />
      )}
    </>
  );
}
function Dashboard({ a, g, file, ranking }: View & { ranking: ReturnType<typeof ranked> }) {
  const stats = a.statistics;
  const [, setParams] = useSearchParams();
  const [metric, setMetric] = useState<'direct' | 'score'>('direct');
  const [hops, setHops] = useState(1);
  const [degree, setDegree] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [extension, setExtension] = useState('');
  const leaders = useMemo(
    () => [...ranking].sort((a, b) => b[metric] - a[metric]),
    [ranking, metric],
  );
  const matches = leaders.filter(
    (l) =>
      (degree === null || g.dependencies.get(l.path)!.size === degree) &&
      l.path.toLowerCase().includes(query.toLowerCase()),
  );
  const report = impact(g, file);
  function pick(path: string) {
    setParams({ file: path }, { replace: true, preventScrollReset: true });
  }
  const dist = new Map<number, number>();
  for (const set of g.dependencies.values()) dist.set(set.size, (dist.get(set.size) ?? 0) + 1);
  const ext = new Map<string, number>();
  for (const f of a.files) {
    const key = f.path.split('.').at(-1)!;
    ext.set(key, (ext.get(key) ?? 0) + 1);
  }
  const graphPath = fileUrl(a._id, 'graph', file);
  return (
    <>
      <div className="metrics">
        {(
          [
            [FileCode2, 'Source files', stats.totalFiles, '#files'],
            [GitFork, 'Internal edges', stats.internalEdges, graphPath],
            [Repeat2, 'Circular groups', stats.circularGroups, '#cycles'],
            [TriangleAlert, 'Unresolved', stats.unresolvedImports, '#warnings'],
            [Package, 'Packages', stats.externalPackages, '#packages'],
            [FileWarning, 'Parse errors', stats.failedFiles, '#warnings'],
          ] as const
        ).map(([Icon, title, value, href]) => (
          <Link
            className="panel"
            key={title}
            to={href}
            onClick={() => document.getElementById(href.slice(1))?.scrollIntoView()}
          >
            <Icon />
            {title}
            <strong>{value}</strong>
          </Link>
        ))}
      </div>
      <div className="columns">
        <section>
          <div className="row">
            <h3>Dependency map</h3>
            <div className="actions">
              <div className="switcher">
                {[1, 2].map((h) => (
                  <button key={h} aria-pressed={hops === h} onClick={() => setHops(h)}>
                    {h} hop{h === 2 ? 's' : ''}
                  </button>
                ))}
              </div>
              <Link to={graphPath} aria-label="Expand dependency map">
                <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="preview">
            <MapView g={g} file={file} focus max={12} hops={hops} preview onSelect={pick} />
          </div>
          <div className="selection" aria-live="polite">
            <div>
              <code title={file}>{base(file)}</code>
              <em>
                {report.total} affected · {report.score}/100 impact
              </em>
            </div>
            <Link to={fileUrl(a._id, 'impact', file)}>
              Impact report <ArrowUpRight />
            </Link>
          </div>
          <em>Choose a node to refocus · Up to 12 files</em>
        </section>
        <section className="ranking">
          <div className="row">
            <h3>File ranking</h3>
            <div className="switcher">
              <button aria-pressed={metric === 'direct'} onClick={() => setMetric('direct')}>
                Importers
              </button>
              <button aria-pressed={metric === 'score'} onClick={() => setMetric('score')}>
                Impact
              </button>
            </div>
          </div>
          <input
            type="search"
            placeholder="Search by file or path"
            aria-label="Search ranked files"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {degree !== null && (
            <button className="chip" onClick={() => setDegree(null)}>
              {degree} outgoing · Clear ×
            </button>
          )}
          <div className="rankList">
            {matches.map((l) => (
              <button
                className="leader"
                key={l.path}
                title={l.path}
                aria-label={'Focus ' + l.path}
                aria-pressed={file === l.path}
                onClick={() => pick(l.path)}
              >
                <code>{base(l.path)}</code>
                <b>
                  {l[metric]}
                  {metric === 'score' ? '/100' : ''}
                </b>
                <i
                  style={{
                    width:
                      (100 * l[metric]) /
                        (metric === 'score' ? 100 : Math.max(1, leaders[0].direct)) +
                      '%',
                  }}
                />
              </button>
            ))}
            {!matches.length && (
              <button
                onClick={() => {
                  setDegree(null);
                  setQuery('');
                }}
              >
                No matches · Clear filters
              </button>
            )}
          </div>
          <em>
            {matches.length} of {a.files.length} files · Select to update map
          </em>
        </section>
        <section id="cycles">
          <h3>Circular dependency groups</h3>
          <p>
            {g.groups.length
              ? 'Mutual imports can make initialisation order fragile. Each example follows real edges.'
              : 'No runtime cycles detected.'}
          </p>
          {g.groups.map((c) => (
            <Link
              key={c.id}
              className="cycle"
              to={fileUrl(a._id, 'graph', c.files[0]) + '&group=' + c.id}
            >
              <span>{c.files.length} files · Inspect group ↗</span>
              <code>{c.cyclePath.map(base).join(' → ')}</code>
            </Link>
          ))}
        </section>
        <section>
          <h3>Dependency distribution</h3>
          <p>Filter the ranking by outgoing import count.</p>
          <Suspense fallback="Loading distribution…">
            <Distribution
              dist={dist}
              selected={degree}
              onPick={(n) => {
                setDegree(n);
                setQuery('');
                document.querySelector('.ranking')?.scrollIntoView({ block: 'nearest' });
              }}
            />
          </Suspense>
        </section>
        <section id="warnings">
          <h3>Analysis warnings</h3>
          {!a.warnings.length && <p>No warnings.</p>}
          <div className="scroll">
            {a.warnings.map((w, i) => (
              <div className="issue" key={i}>
                <Link to={fileUrl(a._id, 'graph', w.filePath)}>
                  {w.filePath} {w.line && '· line ' + w.line}
                </Link>
                {w.message}
              </div>
            ))}
          </div>
        </section>
        <section id="packages">
          <h3>External imports</h3>
          <p>{a.assets} asset references excluded</p>
          <div className="scroll">
            {a.external.map((e) => (
              <div className="pair" key={e.name}>
                <code>
                  {e.name} {e.builtin && '(built-in)'}
                </code>
                {e.count}
              </div>
            ))}
          </div>
        </section>
      </div>
      <section id="files">
        <h3>Repository structure</h3>
        <div className="actions extensions">
          <button aria-pressed={!extension} onClick={() => setExtension('')}>
            All files
          </button>
          {[...ext].map(([key, n]) => (
            <button key={key} aria-pressed={extension === key} onClick={() => setExtension(key)}>
              .{key} · {n}
            </button>
          ))}
        </div>
        <Tree
          paths={[...g.dependencies.keys()].filter(
            (p) => !extension || p.endsWith('.' + extension),
          )}
          id={a._id}
        />
      </section>
    </>
  );
}
function Tree({ paths, id }: { paths: string[]; id: string }) {
  const folders = Map.groupBy(paths, (p) => p.slice(0, p.lastIndexOf('/') + 1) || './');
  return (
    <>
      {[...folders].map(([name, items]) => (
        <details key={name}>
          <summary>
            {name} ({items.length})
          </summary>
          {items.map((p) => (
            <Link className="mono" key={p} to={fileUrl(id, 'graph', p)}>
              {base(p)}
            </Link>
          ))}
        </details>
      ))}
    </>
  );
}
function Report({ a, g, file, types }: View) {
  const r = impact(g, file);
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('All'),
    [sort, setSort] = useState('Distance');
  const rows = r.affected.filter(
    (x) =>
      x.path.toLowerCase().includes(search.toLowerCase()) &&
      (filter === 'All' || (filter === 'Direct') === (x.distance === 1)),
  );
  if (sort === 'File') rows.sort((x, y) => x.path.localeCompare(y.path));
  if (sort === 'Farthest') rows.reverse();
  return (
    <>
      <h1>Impact report</h1>
      <p className="mono">
        {file} · {types ? 'Including types' : 'Runtime only'}
      </p>
      <div className="columns report">
        <section>
          <Score g={g} file={file} />
          <h3>Review plan</h3>
          <p>
            {r.total
              ? 'Review immediate importers first. Run tests for each affected path.'
              : 'No observed consumers. Check dynamic callers and external entry points.'}{' '}
            {g.circular.has(file) && 'Check module initialisation order inside the cycle.'}
          </p>
          <Link to="/docs">How scoring works →</Link>
        </section>
        <section>
          <h3>{r.total} potentially affected files</h3>
          <input
            aria-label="Search affected files"
            placeholder="Search affected files"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="actions">
            <select
              aria-label="Relationship"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {['All', 'Direct', 'Indirect'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              {['Distance', 'Farthest', 'File'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {rows.map((x) => (
            <details key={x.path}>
              <summary>
                <code>{x.path}</code> · {x.distance === 1 ? 'Direct' : 'Indirect'} · {x.distance}{' '}
                hop{x.distance === 1 ? '' : 's'} · View path
              </summary>
              <code className="pathLinks">
                {r.pathTo(x.path).map((p, i) => (
                  <span key={p}>
                    {i > 0 && ' → '}
                    <Link to={fileUrl(a._id, 'graph', p, types)} title={p}>
                      {p}
                    </Link>
                  </span>
                ))}
              </code>
              <Link to={fileUrl(a._id, 'impact', x.path, types)}>Inspect file →</Link>
            </details>
          ))}
          {!rows.length && (
            <p>
              No matching consumers.{' '}
              {r.total > 0 && (
                <button
                  onClick={() => {
                    setSearch('');
                    setFilter('All');
                  }}
                >
                  Reset filters
                </button>
              )}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
