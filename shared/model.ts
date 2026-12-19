export const extensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
export const limits = {
  upload: 10 * 1024 ** 2,
  expanded: 40 * 1024 ** 2,
  file: 512 * 1024,
  files: 300,
  entries: 2000,
  depth: 25,
  edges: 10000,
  seconds: 30,
};
export type Kind = 'static' | 'dynamic' | 'require' | 're-export' | 'side-effect' | 'type-only';
export interface Edge {
  source: string;
  target: string;
  kinds: Kind[];
  occurrences: number;
  lines: number[];
}
export interface Source {
  path: string;
  sizeBytes: number;
  lineCount: number;
  failed: boolean;
}
export interface Warning {
  code: string;
  filePath: string;
  message: string;
  line?: number;
}
export interface Group {
  id: string;
  files: string[];
  cyclePath: string[];
}
export interface Summary {
  _id: string;
  repositoryName: string;
  createdAt: string;
  expiresAt: string;
  status: 'completed' | 'partial';
  statistics: {
    totalFiles: number;
    parsedFiles: number;
    failedFiles: number;
    internalEdges: number;
    externalPackages: number;
    unresolvedImports: number;
    circularGroups: number;
  };
}
export interface Analysis extends Summary {
  files: Source[];
  edges: Edge[];
  circularGroups: Group[];
  warnings: Warning[];
  external: { name: string; count: number; builtin: boolean }[];
  assets: number;
  analyzerVersion: string;
}
