# CodeZero development log

Three reviews used **CodeZero 2.3.5 → Git Tree → Diff** in the Impact Lens VS Code workspace. OpenAI Codex operated the extension, interpreted the diffs, implemented changes and ran the checks. CodeZero displayed repository history and source changes. The findings below are the reviewer's conclusions. CodeZero Chat did not generate suggestions for these reviews.

## 1. Verify the frontend dependency boundary

**Problem.** Does the score extraction actually remove the circular dependency between the repository page and explorer?

**Context and action.** Selected commit [3101771](https://github.com/bigturtle679/impactlens/commit/3101771) and opened the Explorer.tsx diff. [CodeZero screenshot](screenshots/code0-architecture.jpg).

**Observation and decision.** The original import combined a runtime component with a type. The new code imports Score from its own file and imports View using import type. Keep the type relationship. Treating it as a runtime edge would give misleading results.

**Independent check.** Passed the Git archive of 3101771 directly to the analysis engine without connecting to MongoDB. The default graph contained only the storefront audit/reconciliation group. With includeTypes enabled, Repository.tsx → Explorer.tsx → Repository.tsx appeared too. This confirms why the default dashboard and type-inclusive view differ.

## 2. Review literal module detection

**Problem.** Can the parser miss a statically known target?

**Context and action.** Selected [7f84081](https://github.com/bigturtle679/impactlens/commit/7f84081) and inspected the ImportExpression and CallExpression branches in [CodeZero’s parser diff](screenshots/code0-parser.jpg).

**Observation and decision.** Both branches accepted StringLiteral alone. A template with no substitutions has a known value too. Extract that value in a shared helper and continue warning on interpolated names. Do not evaluate source expressions.

**Independent check.** Added a ZIP fixture with two fixed references to orders and two interpolated paths. Before the change the test expected one edge and received zero. After [dee8213](https://github.com/bigturtle679/impactlens/commit/dee8213), the two references produce one edge with two kinds and two occurrences. Both interpolated paths still raise warnings.

## 3. Check cycle grouping and impact paths

**Problem.** Can a one-way edge into a completed component merge independent cycles?

**Context and action.** Selected [a6f16fb](https://github.com/bigturtle679/impactlens/commit/a6f16fb) and traced the active stack, low-link updates and group construction in [CodeZero’s graph diff](screenshots/code0-graph.jpg).

**Observation and decision.** The active-set check correctly ignores already completed components. Retain the implementation and strengthen its tests. A self-import at the root of a larger component should not obscure a useful multi-file example.

**Independent check.** [95c0d8b](https://github.com/bigturtle679/impactlens/commit/95c0d8b) adds mutually linked pairs A/B and C/D with C → A and C → C. The expected cycle examples are A → B → A and C → D → C. The import path D → C → A is real. Selecting C affects only D. The existing diamond test also verifies deterministic alphabetical tie-breaking.

## Chat availability and AI disclosure

The Git Tree operations use file selections and diffs, so there were no prompts or generated answers for those actions. A separate attempt to use CodeZero Chat with Copilot used this prompt:

> Review docs/architecture.md and the workspace package.json files. For this MERN ZIP dependency analyser, identify one unnecessary coupling and one concrete way to keep analysis testable without MongoDB. Review only, do not edit. Only read those files in Impact Lens, skip .local, .env and node_modules. Answer in 100 words or less.

The extension reported a missing Copilot CLI. Earlier Claude requests showed a sign-in error. Neither failure counts as a successful AI chat review. Codex also assisted with architecture, implementation, fixture design, browser verification, debugging and documentation. See [verification notes](testing.md).
