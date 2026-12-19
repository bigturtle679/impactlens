import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Archive,
  ArrowUpFromLine,
  Box,
  Boxes,
  Download,
  FileCode2,
  GitFork,
  History,
  LoaderCircle,
  Play,
  RefreshCw,
  Repeat2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { date, endpoint, request, useCreate, type History as Records } from './api';
import { limits, type Summary } from '../../shared/model.ts';
import { Diagram } from './Diagram';

function Demo({ create }: { create: ReturnType<typeof useCreate> }) {
  return (
    <button
      type="button"
      className="primary"
      disabled={create.isPending}
      onClick={() => create.mutate(undefined)}
    >
      {create.isPending && !create.variables ? (
        <>
          <LoaderCircle className="spin" />
          Analysing…
        </>
      ) : (
        <>
          <Play /> Load demo
        </>
      )}
    </button>
  );
}
export function Workspace({ history = false }: { history?: boolean }) {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['history', page, history],
    queryFn: () => request<Records>('?page=' + page + '&size=' + (history ? 15 : 5)),
  });
  const create = useCreate();
  if (q.isPending) return <p role="status">Loading workspace…</p>;
  if (q.isError)
    return (
      <div role="alert">
        {q.error.message}{' '}
        <button onClick={() => q.refetch()}>
          <RefreshCw /> Retry
        </button>
      </div>
    );
  const { data, meta } = q.data;
  const sum = (key: keyof Summary['statistics']) => data.reduce((n, s) => n + s.statistics[key], 0);
  return (
    <>
      <h1>{history ? 'Analysis history' : 'Workspace overview'}</h1>
      <p>
        {history
          ? 'Open or manage saved snapshots in this browser.'
          : 'Explore dependencies and trace the impact of code changes.'}
      </p>
      {!history && (
        <>
          <section className="hero">
            <div className="relative">
              <small>
                <Box /> Interactive example
              </small>
              <h2>Trace a change</h2>
              <p>
                Pick a file to see who depends on it. Load the full storefront demo or explore your
                own code.
              </p>
              <div className="actions">
                <Demo create={create} />
                <Link className="button" to="/new">
                  <ArrowUpFromLine /> Upload ZIP
                </Link>
              </div>
            </div>
            <Diagram />
          </section>
          {data.length > 0 && (
            <>
              <div className="row">
                <h3>Recent activity</h3>
                <span>Latest {data.length} snapshots</span>
              </div>
              <div className="metrics">
                {(
                  [
                    [Boxes, 'Analyses', data.length],
                    [FileCode2, 'Source files', sum('totalFiles')],
                    [GitFork, 'Dependencies', sum('internalEdges')],
                    [Repeat2, 'Circular groups', sum('circularGroups')],
                  ] as const
                ).map(([Icon, label, n]) => (
                  <section key={label}>
                    <Icon />
                    {label}
                    <strong>{n}</strong>
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {create.error && <p role="alert">{create.error.message} Try loading again.</p>}
      <div className="row">
        <h3>{history ? meta.total + ' saved' : 'Recent analyses'}</h3>
        {!history && (
          <Link to="/history">
            View history <ArrowRight />
          </Link>
        )}
      </div>
      {data.length ? (
        <RecordsList
          data={data}
          onDelete={() => {
            if (data.length === 1 && page > 1) setPage(page - 1);
          }}
        />
      ) : (
        <section className="empty">
          <History />
          <h3>No analyses yet</h3>
          <p>Load the demo or upload a repository to save your first snapshot.</p>
          {history ? (
            <Demo create={create} />
          ) : (
            <Link to="/new">
              Start an analysis <ArrowRight />
            </Link>
          )}
        </section>
      )}
      {history && meta.total > meta.size && (
        <div className="row">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page}
          <button disabled={page * meta.size >= meta.total} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
      <p className="foot">
        Workspace expires {date(meta.expiresAt)}. Only structural metadata is saved.
      </p>
    </>
  );
}
function RecordsList({ data, onDelete }: { data: Summary[]; onDelete: () => void }) {
  const [query, search] = useState(''),
    [order, sort] = useState('Newest');
  const matches = data.filter((row) =>
    row.repositoryName.toLowerCase().includes(query.toLowerCase()),
  );
  if (order !== 'Newest')
    matches.sort((a, b) =>
      order === 'Name'
        ? a.repositoryName.localeCompare(b.repositoryName)
        : b.statistics.totalFiles - a.statistics.totalFiles,
    );
  const cache = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<Summary>();
  const remove = useMutation({
    mutationFn: (id: string) => request('/' + id, 'DELETE'),
    onSuccess: () => {
      dialog.current?.close();
      cache.removeQueries({ queryKey: ['analysis', selected?._id] });
      cache.invalidateQueries({ queryKey: ['history'] });
      onDelete();
    },
  });
  return (
    <section className="list">
      {data.length > 1 && (
        <div className="actions listFilters">
          <input
            type="search"
            placeholder="Filter this page…"
            aria-label="Filter snapshots on this page"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select value={order} onChange={(e) => sort(e.target.value)} aria-label="Sort this page">
            <option>Newest</option>
            <option>Name</option>
            <option>Most files</option>
          </select>
        </div>
      )}
      {!matches.length && <button onClick={() => search('')}>No matches · Reset</button>}
      {matches.map((r) => (
        <div className="record" key={r._id}>
          <Link to={'/analyses/' + r._id}>
            <Box />
            <span>
              {r.repositoryName}
              <em>
                {date(r.createdAt)} · {r.status}
              </em>
            </span>
          </Link>
          <span>
            {r.statistics.totalFiles} files · {r.statistics.internalEdges} edges ·{' '}
            {r.statistics.circularGroups} circular groups
          </span>
          <div className="actions">
            <a aria-label="Export JSON" href={endpoint + '/' + r._id + '/export'}>
              <Download />
            </a>
            <button
              aria-label="Delete analysis"
              className="ghost"
              onClick={() => {
                remove.reset();
                select(r);
                dialog.current?.showModal();
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
      ))}
      <dialog ref={dialog}>
        <h3>Delete {selected?.repositoryName}?</h3>
        <p>This snapshot will be permanently removed.</p>
        {remove.error && <p role="alert">{remove.error.message}</p>}
        <div className="actions">
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            className="danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate(selected!._id)}
          >
            Delete snapshot
          </button>
        </div>
      </dialog>
    </section>
  );
}
export function Upload() {
  const create = useCreate(),
    input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>(),
    [name, setName] = useState(''),
    [error, setError] = useState(''),
    [over, setOver] = useState(false);
  function pick(f?: File) {
    if (!f) return;
    create.reset();
    const message = !/\.zip$/i.test(f.name)
      ? 'Choose a ZIP file.'
      : f.size > limits.upload
        ? 'ZIP exceeds 10 MiB.'
        : '';
    setError(message);
    setFile(message ? undefined : f);
    setName(message ? '' : f.name.slice(0, -4).slice(0, 100));
  }
  return (
    <div className="narrow">
      <h1>New analysis</h1>
      <p>Upload a repository or try the e-commerce demo.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!file || !name.trim() || create.isPending) return;
          const body = new FormData();
          body.append('repositoryName', name.trim());
          body.append('repository', file);
          create.mutate(body);
        }}
      >
        <input
          type="file"
          hidden
          ref={input}
          aria-label="Repository ZIP"
          accept=".zip"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={create.isPending}
          className={'drop ' + (over ? 'over' : '')}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!create.isPending) pick(e.dataTransfer.files[0]);
          }}
          onClick={() => input.current?.click()}
        >
          {file ? <Archive /> : <UploadCloud />}
          {file?.name ?? 'Drop a ZIP here or browse files'}
          <em>JS, JSX, TS, TSX, MJS, CJS · 10 MiB max</em>
        </button>
        <label>
          Repository name
          <input
            placeholder="my-repository"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <p>
          Up to 40 MiB expanded, 2,000 entries, 25 folders deep, 300 source files, 512 KiB per file,
          10,000 edges and 30 seconds.
        </p>
        <p>
          Remove secrets before uploading. The server reads files in memory and retains paths,
          import metadata and results for up to seven days.
        </p>
        {(error || create.error) && <p role="alert">{error || create.error?.message}</p>}
        <div className="actions">
          <button className="primary" disabled={!file || !name.trim() || create.isPending}>
            Analyse repository <ArrowRight />
          </button>
          <Demo create={create} />
          <a href="/api/v1/demo.zip">
            <Download /> Demo ZIP
          </a>
        </div>
        {create.isPending && <p role="status">Processing repository and saving analysis…</p>}
      </form>
    </div>
  );
}
