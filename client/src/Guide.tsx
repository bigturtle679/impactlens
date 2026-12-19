import { useState } from 'react';
import { Link } from 'react-router-dom';
export function Settings() {
  const [types, setTypes] = useState(localStorage.getItem('types') === '1');
  return (
    <div className="narrow">
      <h1>Settings</h1>
      <section>
        <h3>Graph defaults</h3>
        <label>
          <input
            type="checkbox"
            checked={types}
            onChange={(e) => {
              setTypes(e.target.checked);
              localStorage.setItem('types', e.target.checked ? '1' : '0');
            }}
          />{' '}
          Include type-only imports when opening a graph
        </label>
        <p>This preference stays on this device. Overview metrics always use runtime edges.</p>
      </section>
      <Link to="/history">Manage saved analyses →</Link>
    </div>
  );
}
export function Guide() {
  return (
    <article className="narrow">
      <h1>How ImpactLens works</h1>
      <p>Understand the impact before you change the code.</p>
      <h3>Start with a ZIP</h3>
      <p>
        Use JS, JSX, TS, TSX, MJS or CJS. Babel identifies literal imports, re-exports and
        unshadowed require calls. Relative paths resolve against the archive alone. Build folders
        and declaration files are skipped.
      </p>
      <h3>Read the arrows</h3>
      <p>
        A → B means A imports B. Changing B may affect A. Breadth-first search follows arrows
        backwards. One hop means direct exposure. Two or more means indirect exposure. Each consumer
        appears once along a shortest path.
      </p>
      <h3>Circular dependency groups</h3>
      <p>
        Tarjan’s depth-first traversal groups files that can reach each other. A self-import also
        counts. A group may contain many loops. Review initialisation order and consider extracting
        shared logic.
      </p>
      <h3>Structural impact</h3>
      <p>
        Multiply the fraction of other files directly affected by 40 and the fraction affected at
        any depth by 45. Add 15 for circular membership and round once. Moderate starts at 20, High
        at 40 and Critical at 70. Below 20 is Low.
      </p>
      <h3>What the score can miss</h3>
      <p>
        The score measures potential exposure. Runtime behaviour, computed imports, aliases, package
        workspaces and individual functions may change the actual outcome. Inspect warnings and run
        tests before refactoring.
      </p>
      <h3>Privacy</h3>
      <p>
        The server processes uploaded code in memory. Your anonymous browser cookie unlocks metadata
        until workspace expiry, up to seven days. Clear individual snapshots in history. Remove
        confidential code and credentials before uploading.
      </p>
      <Link to="/new">Try a repository →</Link>
    </article>
  );
}
