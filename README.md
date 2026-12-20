# ImpactLens

**Understand the impact before you change the code.**

When you edit a shared service, which other files deserve a closer look? ImpactLens turns a JavaScript or TypeScript ZIP into an interactive dependency map. Choose a file to see its direct and indirect consumers, the shortest import paths that connect them and the files involved in circular imports.

**[Open ImpactLens](https://impactlens-parth.onrender.com/)** and select **Load demo**. No account or upload is needed. The [free Render service](https://render.com/docs/free) sleeps after 15 minutes of inactivity, so the first visit may take about a minute. Share the homepage link because saved analyses are private to each browser.

![Payment service and five direct consumers](docs/screenshots/graph.png)

## Try it locally

### 1. Install prerequisites

Use a Windows, macOS or Linux computer with [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/en/download) 24.14 or later in the 24.x line, npm 11 and a current browser. Node runs the server's TypeScript directly. Choose **one** database option, either [MongoDB Community 8](https://www.mongodb.com/docs/manual/installation/) or [Docker with Compose v2](https://docs.docker.com/compose/install/). Docker is optional. No cloud credentials are required.

### 2. Clone and install

Run these commands from a terminal. On Windows use PowerShell. Run all subsequent commands in the repository root.

```sh
git --version
node --version
npm --version
git clone https://github.com/bigturtle679/impactlens.git
cd impactlens
npm ci
```

The root install includes all workspaces. Copy the defaults once on a fresh clone. In PowerShell run `Copy-Item .env.example .env`. In macOS or Linux terminals run `cp .env.example .env`. Keep this file private.

### 3. Start MongoDB

- **Docker** — Start Docker Desktop or the Docker daemon, then run `docker compose up -d mongodb`. Check `docker compose ps` and wait for MongoDB to accept connections.
- **Native MongoDB** — Start the MongoDB service installed for your OS. If you installed only the server executable, create an empty data directory outside the repository and run `mongod --dbpath "/absolute/path/to/data" --bind_ip 127.0.0.1` in a separate terminal. Substitute your directory and leave that terminal open.

Both options use port 27017. Start only one.

### 4. Run and verify

```sh
npm run dev
```

Leave the process running. Open [the health endpoint](http://localhost:5173/api/v1/health) and look for `"status":"ready"`. Open [the workspace](http://localhost:5173) and select **Load demo**. Expect 27 source files, 33 internal edges and one intentional warning. To test uploads, download the [demo ZIP](http://localhost:5173/api/v1/demo.zip) and upload it through **New analysis**.

Press **Ctrl+C** to stop the app. If using Docker, run `docker compose down` to stop MongoDB and keep its data volume. For later runs restart MongoDB and run `npm run dev`.

### Troubleshooting

- **Database startup error** — Check MongoDB is listening on `127.0.0.1:27017`, then restart the app. For Docker, inspect `docker compose logs mongodb`.
- **Port already in use** — Free ports 5000 and 5173. If macOS AirPlay Receiver occupies 5000, disable it temporarily or change both `PORT` and the proxy target in `client/vite.config.ts`.
- **Unexpected request origin** — Open exactly `http://localhost:5173` during development. If testing the built app, stop the dev server, change `CLIENT_ORIGIN` in `.env` to `http://localhost:5000`, run `npm run build` then `npm start` and open that address. Restore the development origin before switching back.
- **PowerShell blocks npm.ps1** — Use `npm.cmd` in place of `npm` and `npx.cmd` in place of `npx`.

## Explore the demo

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

| Command                              | Purpose                                                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Vite and Express in watch mode                                                                            |
| `npm run lint` / `npm run typecheck` | ESLint and strict TypeScript                                                                              |
| `npm test`                           | Vitest, Supertest and React Testing Library with local MongoDB                                            |
| `npm run test:coverage`              | Same tests with an 80% line threshold for the engine                                                      |
| `npm run build`                      | Type-check and build the client                                                                           |
| `npm start`                          | Serve the built SPA and API together after setting the origin as described above.                         |
| `npm run test:e2e`                   | After building and running `npx playwright install chromium`, run isolated Chromium journeys on port 5101 |

A local verification run passed 52 Vitest tests and three Playwright journeys. The engine and shared graph measured 97.86% line coverage. See [verification notes](docs/testing.md) for scope and reproducibility.

## Code0 development experience

Codex operated the Code0 VS Code extension for three focused reviews and checked its suggestions against the source and tests. The [review log](docs/code0-usage.md) includes prompts, screenshots, corrections and outcomes.

1. **Architecture** — Code0 suggested testing the analyser without MongoDB. The existing in-memory ZIP tests already covered that boundary, so no extra abstraction was needed.
2. **TypeScript parsing** — Code0 helped distinguish external import assignments from local aliases. Inspecting Babel's actual syntax tree corrected the suggested node name. A regression test now verifies both runtime and type-only edges.
3. **Graph traversal** — Code0 proposed a cycle with two equally short paths. A test confirmed that the graph counts each consumer once and consistently selects the same shortest path.

## Boundaries and privacy

The API accepts up to 10 MiB compressed, 40 MiB declared expanded, 2,000 entries, 25 directories deep, 300 source files, 512 KiB per source and 10,000 unique edges. A worker has 30 seconds. Archives stay in memory. The server never installs or executes the uploaded project.

Remove secrets before uploading. Names, paths, imports and diagnostics can themselves be sensitive. A random HTTP-only cookie identifies an anonymous workspace. MongoDB stores a hash of the token and snapshot metadata until the workspace expires after seven days. A new snapshot inherits the remaining lifetime. Use history to remove snapshots sooner.

Computed imports, runtime injection, bundler aliases and cross-package resolution can hide dependencies. The analyser works at file level. Future work could add explicit tsconfig paths and comparisons between snapshots.

[Architecture and algorithms](docs/architecture.md) · [REST API](docs/api.md) · [Testing and limitations](docs/testing.md)

Built by [Parth Mande](https://github.com/bigturtle679).
