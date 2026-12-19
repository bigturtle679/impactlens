# ImpactLens

**Understand the impact before you change the code.**

When you edit a shared service, which other files deserve a closer look? ImpactLens turns a JavaScript or TypeScript ZIP into an interactive dependency map. Choose a file to see its direct and indirect consumers, the shortest import paths that connect them and the files involved in circular imports.

![Payment service and five direct consumers](docs/screenshots/graph.png)

## Try it locally

Use Node.js 24.14 or newer in the 24.x line, npm 11 and MongoDB 8. The server runs TypeScript directly using Node’s built-in type stripping.

```sh
git clone https://github.com/bigturtle679/impactlens.git
cd impactlens
npm ci
```

Copy `.env.example` to `.env` with `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux. Defaults work with local MongoDB. Start your local MongoDB service or run `docker compose up -d mongodb`. Then run `npm run dev`.

Open [the workspace](http://localhost:5173) and select **Load demo**. Alternatively, download the [demo ZIP](http://localhost:5173/api/v1/demo.zip) from the running server and upload it through **New analysis**. Each upload creates a separate snapshot.

Try the interactive example on the home page to see how selecting a different file changes the affected count. Press **Ctrl+K** or **⌘K** to jump to a page or search files in an open snapshot.

1. Check the missing mail adapter warning in the [storefront example](examples/ecommerce-demo/src).
2. Click a distribution bar to filter the ranking by outgoing import count. Clear the filter and switch between **Importers** and **Impact**. Select `paymentService.ts` to see its five direct consumers on the map.
3. Select **Open graph**. Click a legend label to highlight a relationship, toggle **Vertical** to change direction or switch to two hops. Toggle type-only imports to see how declarations affect reachability.
4. Open **Impact report**. Six more files depend on the payment service indirectly. Filter by indirect consumers and expand a row to trace the path.
5. Inspect the audit and reconciliation cycle. Return to history to reopen, export JSON or delete a snapshot.

[Workspace](docs/screenshots/home.png) · [Repository dashboard](docs/screenshots/dashboard.png) · [Impact report](docs/screenshots/report.png)

## How it works

```mermaid
flowchart LR
  UI[React + Vite] --> API[Express API]
  API --> W[Node worker]
  W --> ZIP[yauzl]
  ZIP --> AST[Babel parser and traversal]
  AST --> G[Resolution and graph analysis]
  G --> API
  API --> DB[(MongoDB via Mongoose)]
  UI --> S[Shared graph functions]
  G --> S
```

The TypeScript monorepo uses npm workspaces. React Router manages shareable view state within a workspace. TanStack Query fetches snapshots, React Flow and Dagre draw the graph, and Recharts shows outgoing dependency counts. Tailwind CSS, Lucide and locally bundled fonts provide the interface. Express validates multipart requests with Multer and Zod.

**A → B means A imports B.** Reverse breadth-first search from B identifies consumers. Tarjan’s algorithm finds strongly connected groups, including self-imports. Runtime views exclude type-only edges by default.

For N files, let M = max(N − 1, 1), D = direct consumers, I = indirect consumers and C = 1 for a circular member, otherwise 0.

```text
Reach = 100 × (D + I) / M
Score = min(100, round(40 × D / M + 45 × (D + I) / M + 15 × C))
```

The score measures structural exposure. Low starts at 0, Moderate at 20, High at 40 and Critical at 70. In the demo, 11 of 26 other files may be affected by a payment service change. That gives 42.3% reach and a score of 27. Use the paths to plan tests. The score cannot predict a regression.

## Configuration and checks

| Variable      | Purpose                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| MONGODB_URI   | Local default `mongodb://127.0.0.1:27017/impactlens`. Keep credentials out of Git.                                                  |
| PORT / HOST   | Express uses port 5000 on 127.0.0.1. Vite proxies /api to that address.                                                             |
| CLIENT_ORIGIN | Allowed browser origin for writes. Defaults to `http://localhost:5173`. Set it to the exact frontend origin when serving the build. |
| NODE_ENV      | Set to production behind HTTPS for Secure cookies.                                                                                  |

| Command                              | Purpose                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Vite and Express in watch mode                                                                                        |
| `npm run lint` / `npm run typecheck` | ESLint and strict TypeScript                                                                                          |
| `npm test`                           | Vitest, Supertest and React Testing Library with local MongoDB                                                        |
| `npm run test:coverage`              | Same tests with an 80% line threshold for the engine                                                                  |
| `npm run build`                      | Type-check and build the client                                                                                       |
| `npm start`                          | Serve the built SPA and API together. For local use set CLIENT_ORIGIN to http://localhost:5000 and open that address. |
| `npm run test:e2e`                   | After building and running `npx playwright install chromium`, run isolated Chromium journeys on port 5101             |

A local verification run passed 52 Vitest tests and three Playwright journeys. The engine and shared graph measured 97.86% line coverage. See [verification notes](docs/testing.md) for scope and reproducibility.

## Boundaries and privacy

The API accepts up to 10 MiB compressed, 40 MiB declared expanded, 2,000 entries, 25 directories deep, 300 source files, 512 KiB per source and 10,000 unique edges. A worker has 30 seconds. Archives stay in memory. The server never installs or executes the uploaded project.

Remove secrets before uploading. Names, paths, imports and diagnostics can themselves be sensitive. A random HTTP-only cookie identifies an anonymous workspace. MongoDB stores a hash of the token and snapshot metadata until the workspace expires after seven days. A new snapshot inherits the remaining lifetime. Use history to remove snapshots sooner.

Computed imports, runtime injection, bundler aliases and cross-package resolution can hide dependencies. The analyser works at file level. Future work could add explicit tsconfig paths and comparisons between snapshots.

[Architecture and algorithms](docs/architecture.md) · [REST API](docs/api.md) · [Testing and limitations](docs/testing.md) · [Three CodeZero AI reviews and screenshots](docs/code0-usage.md)

Built by [Parth Mande](https://github.com/bigturtle679).
