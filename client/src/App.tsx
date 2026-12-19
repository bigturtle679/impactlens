import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Plus,
  History,
  BookOpen,
  Settings2,
  Menu,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { Workspace, Upload } from './Workspace';
import { QuickJump } from './QuickJump';
import { Guide, Settings } from './Guide';
const Repository = lazy(() => import('./Repository'));
const nav = [
  ['/', 'Overview', LayoutDashboard],
  ['/new', 'New analysis', Plus],
  ['/history', 'Analysis history', History],
  ['/docs', 'Documentation', BookOpen],
  ['/settings', 'Settings', Settings2],
] as const;
export default function App() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false),
    [renewed, setRenewed] = useState(false);
  const explorer = pathname.endsWith('/graph');
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const refresh = () => setRenewed(true);
    window.addEventListener('renewed', refresh);
    return () => window.removeEventListener('renewed', refresh);
  }, []);
  return (
    <div className={'shell ' + (explorer ? 'compact ' : '') + (open ? 'expanded' : '')}>
      <aside>
        <Link className="brand" to="/">
          <img width="32" src="/lens.svg" alt="" />
          <span>ImpactLens</span>
        </Link>
        <nav>
          {nav.map(([to, title, Icon], i) => (
            <div key={to}>
              {(i === 0 || i === 3) && <small>{i ? 'Resources' : 'Workspace'}</small>}
              <NavLink title={title} onClick={() => setOpen(false)} to={to}>
                <Icon />
                <span>{title}</span>
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="private">
          <ShieldCheck />
          <span>
            Private workspace<em>7-day retention</em>
          </span>
        </div>
      </aside>
      <div className="stage">
        <header>
          <button
            aria-label="Toggle navigation"
            className="ghost menu"
            onClick={() => setOpen(!open)}
          >
            <Menu />
          </button>
          <Link to="/">Workspace</Link>
          <ChevronRight />
          {nav.find((n) => n[0] === pathname)?.[1] ??
            (explorer
              ? 'Dependency graph'
              : pathname.endsWith('/impact')
                ? 'Impact report'
                : 'Repository')}
          <QuickJump pages={nav.map(([url, label]) => ({ url, label }))} />
          <Link className="button primary" to="/new">
            <Plus /> New analysis
          </Link>
        </header>
        {renewed && (
          <div className="notice">Your previous workspace expired. A fresh workspace is ready.</div>
        )}
        <main>
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Workspace key="home" />} />
              <Route path="/new" element={<Upload />} />
              <Route path="/history" element={<Workspace history key="history" />} />
              <Route path="/docs" element={<Guide />} />
              <Route path="/settings" element={<Settings />} />
              {['', '/graph', '/impact'].map((view) => (
                <Route
                  key={view}
                  path={'/analyses/:id' + view}
                  element={<Repository view={view} />}
                />
              ))}
              <Route path="*" element={<Link to="/">Return to workspace</Link>} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
