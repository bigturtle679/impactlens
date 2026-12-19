import { useEffect, useRef, useState } from 'react';
import { useNavigate, useMatch } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Search, ArrowUpRight } from 'lucide-react';
import { fileUrl } from './api';
import type { Analysis } from '../../shared/model.ts';

export function QuickJump({ pages }: { pages: { label: string; url: string }[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, filter] = useState('');
  const [index, choose] = useState(0);
  const [items, setItems] = useState(pages);
  const id = useMatch('/analyses/:id/*')?.params.id;
  const cache = useQueryClient(),
    navigate = useNavigate();
  const results = items
    .filter((x) => x.label.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 12);
  function open() {
    const current = cache.getQueryData<{ data: Analysis }>(['analysis', id])?.data;
    const files =
      current?.files.map((f) => ({ label: f.path, url: fileUrl(current._id, 'graph', f.path) })) ??
      [];
    setItems([...pages, ...files]);
    filter('');
    choose(0);
    dialog.current?.showModal();
    input.current?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) open();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  function go(url: string) {
    dialog.current?.close();
    navigate(url);
  }
  return (
    <>
      <button className="jump ml-auto" onClick={open} aria-label="Quick jump">
        <Search />
        <span>Jump to…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog ref={dialog} className="palette" aria-label="Quick jump">
        <input
          ref={input}
          placeholder={id ? 'Find a page or repository file' : 'Find a page'}
          aria-label="Search destinations"
          value={query}
          onChange={(e) => {
            filter(e.target.value);
            choose(0);
          }}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === 'Enter') go(results[index].url);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const next =
                (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
              choose(next);
              dialog.current
                ?.querySelectorAll('button')
                [next]?.scrollIntoView({ block: 'nearest' });
            }
          }}
        />
        {!results.length && <p>No matches. Try a shorter name.</p>}
        {results.map(({ url, label }, i) => (
          <button key={url} className={index === i ? 'current' : ''} onClick={() => go(url)}>
            {label}
            <ArrowUpRight />
          </button>
        ))}
        <em>↑ ↓ Navigate · Enter to open · Esc to close</em>
      </dialog>
    </>
  );
}
