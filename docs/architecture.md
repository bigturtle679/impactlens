# Architecture

The client owns navigation, search, view filters and rendering. TanStack Query caches snapshots. Express owns anonymous workspace access, validation and persistence. Each upload runs in a time-limited worker. The worker opens a ZIP in memory, collects source paths, parses imports with Babel and resolves them against the archive alone.

Shared TypeScript functions build adjacency lists, find circular groups and calculate potential impact. Both the API and the interactive graph can use the same algorithms. MongoDB stores immutable analysis metadata with a seven-day lifetime. No source or archive is required to reopen an analysis.
