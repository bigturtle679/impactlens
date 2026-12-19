# Request lifecycle and algorithms

## Data flow

1. The React client posts multipart form data or requests the bundled demo. The ZIP download and demo worker input come from the same directory under examples.
2. Express checks database readiness, throttles requests, verifies the browser origin on writes and resolves the anonymous workspace. A random 32-byte bearer token stays in an HTTP-only SameSite Strict cookie. MongoDB holds its SHA-256 digest. No signing secret is needed because the cookie contains no trusted claims.
3. Multer buffers one bounded upload. Zod validates the name. A Node worker receives the bytes so parsing cannot monopolise the API event loop. The parent caps concurrency and terminates the worker on timeout.
4. The archive reader checks central-directory metadata and reads eligible files sequentially. It verifies streamed source sizes and CRCs. Disallowed entries invalidate the archive. Generated, sensitive and unrelated content is skipped. The ZIP never becomes a filesystem tree.
5. Babel builds an AST per source. Traversal captures import declarations, re-exports, dynamic string literals and unshadowed require calls. Parse failures and unknown computed targets generate diagnostics. At least one source must parse.
6. A resolver uses POSIX paths and an in-memory set. It tries the exact path, a TypeScript fallback for missing .js targets in TS/TSX, then .ts, .tsx, .js, .jsx, .mjs and .cjs, then directory indexes in the same order. It records ambiguous and case-only matches. Bare package subpaths are grouped by package. Built-ins and assets stay out of runtime adjacency.
7. A pair of paths identifies an edge. Each edge retains kinds, line numbers and occurrence count. Mixed edges remain active when type-only edges are hidden.
8. The worker limits the serialized result to 12 MiB before transfer. Express checks BSON size before saving a snapshot. The detail view retrieves it by id, workspace and unexpired timestamp.

## Graph traversal

In [shared/graph.ts](../shared/graph.ts), each node owns a set of dependencies and a reverse set of dependents. Initialise both maps for every source, including isolated files. Sort neighbours once so tied shortest paths are reproducible. Sorting adds up to O(V log V + E log V) for simple graphs with bounded path comparisons.

**Impact.** Enqueue the chosen file at distance zero. When a consumer is first encountered, record its parent and distance before enqueuing. The queue uses a growing array with forward iteration. BFS processes one distance at a time, so the first discovery is shortest. The starting file already has a distance and cannot count itself. To explain a result, follow parent links from that consumer back to the selected file. One traversal costs O(V + E) time and O(V) extra space. Reconstructing a path costs its length. Ranking all files runs a traversal per file and costs O(V(V + E)). The input limit of 300 files keeps that trade-off practical.

**Circular groups.** Tarjan assigns each node a discovery index and a low link, then pushes it onto an active stack. On return from a DFS child, fold in its low link. An edge to an active previously visited file uses its discovery index. Ignore edges into completed components. When low equals index, pop through that root. Keep multi-file components and singletons with self-imports. A second restricted DFS finds a real path back to the root inside each retained component. Components are disjoint, so these traversals together take O(V + E). Recursion depth is bounded by the file limit.

## Storage and presentation

Workspace token hashes have a unique index. Both collections have expiration indexes. Snapshots have a compound workspace, createdAt and id index for deterministic history. Ownership and expiry are checked in each read or deletion because MongoDB cleanup is asynchronous. This is a browser-bound workspace. Losing the cookie loses access.

React Router stores file selection, type mode and circular group in the URL. Query caches snapshots. Search, focus and filters use component state. Only a display preference is in local storage. Browser and API import the same traversal code. Filtering affects the canvas alone. For more than 80 files, the initial canvas shows up to 80 within two hops of the highest score. Smaller focused graphs start at one hop. Dagre handles common layouts. A grid avoids expensive layout passes above 100 visible nodes or 400 visible edges.
