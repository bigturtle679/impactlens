import { parse } from '@babel/parser';
import { createRequire } from 'node:module';
import type { Kind } from '../../../shared/model.ts';
import { limit } from './error.ts';
const traverse: typeof import('@babel/traverse').default = createRequire(import.meta.url)(
  '@babel/traverse',
).default;
export interface Reference {
  kind: Kind;
  name?: string;
  line?: number;
}
function literalTarget(node?: import('@babel/traverse').NodePath['node']) {
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0].value.cooked ?? undefined;
}

export function references(path: string, source: string) {
  const ast = parse(source, {
    sourceType: 'unambiguous',
    createImportExpressions: true,
    plugins: [
      ...(path.endsWith('.ts') ? [] : ['jsx' as const]),
      ...(/\.tsx?$/.test(path) ? ['typescript' as const] : []),
    ],
  });
  const refs: Reference[] = [];
  function add(kind: Kind, node: { loc?: { start: { line: number } } | null }, name?: string) {
    if (refs.length >= 20000 || (name?.length ?? 0) > 512)
      limit('Too many references or import path too long.');
    refs.push({ kind, name, line: node.loc?.start.line });
  }
  traverse(ast, {
    TSImportEqualsDeclaration({ node }) {
      const ref = node.moduleReference;
      if (ref.type === 'TSExternalModuleReference') {
        add(node.importKind === 'type' ? 'type-only' : 'require', node, ref.expression.value);
      }
    },
    ImportDeclaration({ node }) {
      const type =
        node.importKind === 'type' ||
        (node.specifiers.length > 0 &&
          node.specifiers.every((s) => s.type === 'ImportSpecifier' && s.importKind === 'type'));
      add(
        type ? 'type-only' : node.specifiers.length ? 'static' : 'side-effect',
        node,
        node.source.value,
      );
    },
    ExportNamedDeclaration({ node }) {
      if (node.source)
        add(
          node.exportKind === 'type' ||
            (node.specifiers.length &&
              node.specifiers.every((s) => s.type === 'ExportSpecifier' && s.exportKind === 'type'))
            ? 'type-only'
            : 're-export',
          node,
          node.source.value,
        );
    },
    ExportAllDeclaration({ node }) {
      add(node.exportKind === 'type' ? 'type-only' : 're-export', node, node.source.value);
    },
    ImportExpression({ node }) {
      add('dynamic', node, literalTarget(node.source));
    },
    CallExpression({ node, scope }) {
      if (
        node.callee.type !== 'Identifier' ||
        node.callee.name !== 'require' ||
        scope.hasBinding('require')
      )
        return;
      const arg = node.arguments[0];
      add('require', node, literalTarget(arg));
    },
  });
  return refs;
}
