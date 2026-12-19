# CodeZero development log

These three reviews used the **CodeZero 2.3.5 VS Code extension** with **OpenRouter → Auto (free)**. Each chat received a focused summary of the public project. The prompts below are verbatim. The provider was asked to reason from those summaries without opening or changing files. OpenAI Codex operated the extension, checked its answers against the repository, wrote the changes and ran the tests. Codex also assisted with the initial design, implementation, debugging and documentation.

## 1. Isolate the analysis engine from the database

**Question.** Can the graph run on both sides of the API, and can the worker’s analysis be tested independently of persistence?

> ImpactLens architecture review. Express calls run(zip), a Node worker calls analyze(buffer), then Express saves metadata via Mongoose. React and Express import shared/graph.ts. Repository.tsx lazy-loads Explorer.tsx, which imports type View from Repository.tsx and Score from Score.tsx. Is there runtime coupling to remove? Suggest one minimal test for this boundary without MongoDB. Use only this context, no tools or edits. Under 100 words.

**Response.** CodeZero suggested checking shared code for browser or Node dependencies, preserving the type-only import across the lazy boundary and testing the analyser with a small in-memory ZIP. [Chat screenshot](screenshots/review-architecture.jpg)

**Decision and verification.** The only import in [graph.ts](../shared/graph.ts) is a type import. There are no platform-specific calls to extract, so adding adapters would create unused code. [Explorer.tsx](../client/src/Explorer.tsx) already uses `import type` for View. CodeZero’s [Git Tree diff](screenshots/code0-architecture.jpg) shows the earlier extraction of Score in [3101771](https://github.com/bigturtle679/impactlens/commit/3101771). Running the analyser on that archive showed the page/explorer cycle only when type imports were enabled.

The suggested isolation test is already covered by [engine.test.ts](../server/tests/engine.test.ts). It passes ZIP buffers directly to `analyze` and asserts file and dependency statistics. The isolated engine suite passed without opening an API or database connection. No extra abstraction or duplicate test was needed.

## 2. Detect TypeScript import assignments

**Question.** Which AST shapes can fall through the existing visitors? The [Git Tree diff](screenshots/code0-parser.jpg) shows the original dynamic import and require handling. A prior change, [dee8213](https://github.com/bigturtle679/impactlens/commit/dee8213), already covered fixed templates.

> ImpactLens parser review. Babel traversal records ImportDeclaration, ExportNamedDeclaration with source, ExportAllDeclaration, ImportExpression and unshadowed require calls. Only string literals and substitution-free templates resolve. Which TypeScript import form can silently lose a real internal edge? Give a minimal fixture, expected kind and precise Babel visitor fix. Use only this context, no tools or edits. Under 100 words.

**First response.** The [initial suggestion](screenshots/review-parser.jpg) used `import foo from getPath()`. Babel rejected this as invalid syntax at 1:16. There is no valid static import edge to recover from this example. I rejected the suggested fallback and supplied a separately reproduced TypeScript case.

> Babel rejects import foo from getPath(). I reproduced an empty result for valid TypeScript import util = require('./util') and import type T = require('./types'). Which AST node and guard should I use, and how should I handle import Alias = Local.Member? Use only this context. No tools or edits. Under 90 words.

**Follow-up and decision.** The [second answer](screenshots/review-followup.jpg) correctly distinguished external module assignments from local namespace aliases. Its proposed node name and source check did not match Babel. Inspecting the parsed nodes showed `TSImportEqualsDeclaration` with a `moduleReference` field. The implementation checks for `TSExternalModuleReference`, takes the string from its expression and uses `importKind` to separate runtime and type-only dependencies.

**Verification.** The new fixture initially returned zero edges. After [446bb2e](https://github.com/bigturtle679/impactlens/commit/446bb2e), it yields one runtime require edge and one type-only edge. The local namespace alias adds no edge or warning. All 22 engine tests passed.

## 3. Check shortest paths through cycles

**Question.** Can a test combine tied paths with a circular dependency and still verify the direction and counts?

> ImpactLens graph review. A imports B means A → B. Reverse BFS starts with the selected file visited, sorts neighbors and records a parent at first discovery. Tarjan propagates child low links and uses discovery indices for active back edges. The cycle witness is a separate DFS restricted to group members. Suggest a concrete test combining a shortest-path tie and a cycle, with expected consumer counts, path and group. Use only this context, no tools or edits. Under 100 words.

**Response.** CodeZero proposed A → B, B → C, C → B, A → D and D → C. It correctly identified two shortest paths from A to C and the B → C → B cycle. Its consumer counts were ambiguous. [Chat screenshot](screenshots/review-graph.jpg)

**Decision and verification.** Select C. B and D import it directly. A reaches it through either B or D and counts once. C was visited at the start and is excluded. The expected total is three. The [regression test](https://github.com/bigturtle679/impactlens/commit/ba22cdb) inserts the D branch first to ensure sorted BFS still chooses A → B → C. It also verifies the real cycle path B → C → B. The test passed without changing the graph algorithm.

This complements the [Git Tree inspection of Tarjan’s active stack](screenshots/code0-graph.jpg) and [earlier test for linked circular groups](https://github.com/bigturtle679/impactlens/commit/95c0d8b).

## Reproduce the checks

Run `npx vitest run server/tests/engine.test.ts server/tests/graph.test.ts` from the project root for the database-independent checks. For API and browser tests, follow the [verification notes](testing.md). Initial sign-in and unavailable provider attempts produced no recommendations and are excluded from these reviews.
