import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, Focus, RotateCcw, X, ArrowUpRight } from 'lucide-react';
import { Score } from './Score';
import type { View } from './Repository';
import { MapView, visible } from './MapView';
import { base, fileUrl } from './api';
export default function Explorer({ a, g, file, types }: View) {
  const [vertical, rotate] = useState(false);
  const [highlight, highlightRole] = useState('');
  const [params, set] = useSearchParams();
  const [search, filter] = useState(''),
    [scope, change] = useState('All files');
  const [focus, toggle] = useState(a.files.length > 15 || params.has('file'));
  const [hops, setHops] = useState(a.files.length > 80 ? 2 : 1);
  const [max, expand] = useState(80),
    [version, reset] = useState(0);
  const group = g.groups.find((c) => c.id === params.get('group'));
  const hidden = a.files.length - visible(g, file, focus, max, group?.files, hops).length;
  const files = a.files.filter(
    (f) =>
      f.path.toLowerCase().includes(search.toLowerCase()) &&
      (scope === 'All files' || (scope === 'Circular' ? g.circular.has(f.path) : f.failed)),
  );
  function select(p: string) {
    const next = new URLSearchParams(params);
    next.set('file', p);
    if (!group?.files.includes(p)) next.delete('group');
    if (!p) toggle(false);
    set(next, { replace: true });
  }
  function showAll() {
    params.delete('group');
    set(params, { replace: true });
    toggle(false);
  }
  return (
    <>
      <div className="toolbar actions">
        <button
          disabled={!file}
          onClick={() => {
            if (group || focus) showAll();
            else toggle(true);
          }}
        >
          <Focus />
          {group || focus ? 'Show full graph' : 'Focus file'}
        </button>
        <button onClick={() => reset((v) => v + 1)}>
          <RotateCcw /> Reset layout
        </button>
        <button onClick={() => rotate((v) => !v)} aria-pressed={vertical}>
          <ArrowDownUp />
          Vertical
        </button>
        <label>
          <input
            type="checkbox"
            checked={types}
            onChange={() => {
              params.set('types', types ? '0' : '1');
              params.delete('group');
              set(params);
            }}
          />{' '}
          Include types
        </label>
        <select
          aria-label="Circular group"
          value={group?.id ?? ''}
          onChange={(e) => {
            const c = g.groups.find((c) => c.id === e.target.value);
            if (!c) return showAll();
            params.set('group', c.id);
            params.set('file', c.files[0]);
            set(params);
          }}
        >
          <option value="">Circular groups ({g.groups.length})</option>
          {g.groups.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} · {c.files.length} files
            </option>
          ))}
        </select>
        <span>{hidden} hidden</span>
        {hidden > 0 && !group && (
          <button
            onClick={() => {
              if (hops === 1) setHops(2);
              else if (max >= a.files.length || hidden + max > a.files.length) showAll();
              else expand(max + 80);
            }}
          >
            {hops === 1 ? 'Two hops' : 'Expand'}
          </button>
        )}
      </div>
      <div className="explorer">
        <section className="browser">
          <small>Files · {files.length}</small>
          <input
            type="search"
            placeholder="Find a file…"
            aria-label="Find a file"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          <select aria-label="Filter files" value={scope} onChange={(e) => change(e.target.value)}>
            {['All files', 'Circular', 'Parse errors'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {!files.length && (
            <button
              onClick={() => {
                filter('');
                change('All files');
              }}
            >
              No matches · Reset
            </button>
          )}
          {[...Map.groupBy(files, (f) => f.path.slice(0, f.path.lastIndexOf('/') + 1) || './')].map(
            ([folder, list]) => (
              <details key={folder} open>
                <summary>{folder}</summary>
                {list.map((f) => (
                  <button
                    className={file === f.path ? 'chosen' : ''}
                    key={f.path}
                    title={f.path}
                    onClick={() => select(f.path)}
                  >
                    {base(f.path)}
                  </button>
                ))}
              </details>
            ),
          )}
        </section>
        <div className="canvas" data-highlight={highlight}>
          <MapView
            key={version}
            g={g}
            file={file}
            focus={focus}
            max={max}
            hops={hops}
            group={group?.files}
            vertical={vertical}
            onSelect={select}
          />
          <div className="legend">
            {[
              ['selected', 'Selected'],
              ['direct', 'Direct'],
              ['indirect', 'Indirect'],
              ['dependency', 'Dependency'],
              ['circular', 'Cycle'],
            ].map(([role, label]) => (
              <button
                key={role}
                title={'Highlight ' + label.toLowerCase() + ' files'}
                aria-pressed={highlight === role}
                onClick={() => highlightRole(highlight === role ? '' : role)}
              >
                {role === 'circular' ? '○' : '●'} {label}
              </button>
            ))}{' '}
          </div>
        </div>
        <section className="inspector">
          {file ? (
            <>
              <div className="row">
                <h3>File impact</h3>
                <button className="ghost" aria-label="Clear selection" onClick={() => select('')}>
                  <X />
                </button>
              </div>
              <code>{file}</code>
              <Score g={g} file={file} />
              <Link className="button primary" to={fileUrl(a._id, 'impact', file, types)}>
                Impact report <ArrowUpRight />
              </Link>
              {group && <p>Cycle · {group.cyclePath.map(base).join(' → ')}</p>}
              {(['dependents', 'dependencies'] as const).map((key) => (
                <div key={key}>
                  <small>
                    {key} · {g[key].get(file)!.size}
                  </small>
                  {[...g[key].get(file)!].map((p) => (
                    <button key={p} title={p} onClick={() => select(p)}>
                      {base(p)}
                    </button>
                  ))}
                </div>
              ))}
            </>
          ) : (
            <p>Select a file to trace its impact.</p>
          )}
        </section>
      </div>
    </>
  );
}
