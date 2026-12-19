# Verification and limitations

On Windows ARM64 with Node 24.14, npm 11.9 and MongoDB 8.2.1, a fresh local clone passed npm ci, lint, the type-checked production build, Vitest coverage and Chromium workflows.

| Scope                    | Verified                                                                                                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graph                    | 13 tests including the 300-file chain, diamonds, ties, self-loops and overlapping groups                                                                                                                         |
| ZIP, parser and resolver | 22 tests including malformed paths, CRC, file limits, type filtering, shadowed require and partial parsing                                                                                                       |
| Supertest and MongoDB    | 13 tests including isolation, expiry, outages, pagination, deletion, export and upload errors                                                                                                                    |
| React Testing Library    | 4 tests covering loading, empty state, retry and file selection                                                                                                                                                  |
| Playwright               | 3 journeys covering the demo, graph selection, paths, cycles, refresh, session isolation, deletion, mobile upload recovery, export, linked charts, keyboard navigation, layout, type imports and history filters |

After the CodeZero Chat reviews, the local V8 run measured 229 of 234 lines (97.86%) across server/src/analysis and shared/graph.ts. This figure excludes the API, worker orchestration and UI. The coverage threshold is 80% of instrumented lines.

## Reproducing checks

Use the commands in the [README](../README.md). The API suite connects only to loopback on TEST_MONGO_PORT (default 27017) and drops its randomly named test database. Playwright starts the compiled app on port 5101 against the local impactlens_e2e database. Test snapshots expire automatically. No production URI is used. Set CAPTURE=1 to write browser screenshots under .local.

## Defects found in development

- The lazy ZIP reader originally waited forever. Starting the first read resolved the stall. The fixture tests exercise that path.
- A 10 MiB plus one byte upload could return a validation error before size classification. An explicit byte check and Supertest regression now enforce 413.
- The first payment graph was hard to read at two hops. A one-hop default for ordinary focused views made the immediate consumer labels readable. Larger repositories retain the capped two-hop view.
- Analysing Git archive 4906cfc found two runtime circular groups, including an unintended relationship between Repository.tsx and Explorer.tsx. Extracting Score.tsx removed the frontend cycle. Archive 3101771 had 62 parsed files, 88 runtime edges and only the deliberate example group. Reproduce with `git archive --format=zip --output=impactlens.zip 3101771` and upload that file.

## Known limitations

- The static graph describes file-level reachability. Conditional execution, injected dependencies, compiler transformations and external consumers can change runtime behaviour.
- Only relative imports receive project-local resolution. Aliases, package exports, monorepo links and computed dynamic targets may be missing. The parser assumes UTF-8 text and can reject uncommon syntax. Generated files are identified by directory and filename conventions.
- Ignored files are never inflated to validate their contents. The archive-wide expanded limit uses declared sizes. The reader checks actual streamed sizes and CRCs for selected sources. Additional guards limit paths and import strings to 512 characters, references to 20,000 per file and 30,000 overall.
- Names and dependency metadata can reveal proprietary information. Use trusted local infrastructure, remove secrets and avoid sharing the browser profile. There is no account recovery. TLS, operational monitoring and stronger per-user quotas would be appropriate before offering a public upload service.
- The full graph can slow down on dense inputs. A group can have many cycles. Only one example is shown per group. Browser verification covered Chromium desktop and simulated mobile widths. Docker Compose is an alternative setup path and was not run in this environment.
