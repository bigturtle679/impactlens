import { useMemo } from 'react';
import { ReactFlow, Background, Controls, MiniMap, MarkerType, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import { FileCode2 } from 'lucide-react';
import { impact, type Graph } from '../../shared/graph.ts';
import { base } from './api';

export function visible(
  g: Graph,
  file: string,
  focus: boolean,
  max: number,
  group?: string[],
  hops = 2,
) {
  if (group) return group;
  if (!focus || !file) return [...g.dependencies.keys()];
  const found = new Set([file]);
  let level = [file];
  for (let hop = 0; hop < hops && found.size < max; hop++) {
    const next: string[] = [];
    for (const p of level)
      for (const v of [...g.dependents.get(p)!, ...g.dependencies.get(p)!]) {
        if (found.size < max && !found.has(v)) {
          found.add(v);
          next.push(v);
        }
      }
    level = next;
  }
  return [...found];
}
type Props = {
  g: Graph;
  file: string;
  focus: boolean;
  max: number;
  group?: string[];
  preview?: boolean;
  vertical?: boolean;
  hops?: number;
  onSelect: (file: string) => void;
};
export function MapView({
  g,
  file,
  focus,
  max,
  group,
  preview,
  vertical = false,
  hops,
  onSelect,
}: Props) {
  const paths = useMemo(
    () => visible(g, file, focus, max, group, hops),
    [g, file, focus, max, group, hops],
  );
  const { nodes, edges } = useMemo(() => {
    const diagram = new dagre.graphlib.Graph()
      .setGraph({
        rankdir: vertical ? 'TB' : 'LR',
        nodesep: 24,
        ranksep: 78,
        ranker: 'longest-path',
      })
      .setDefaultEdgeLabel(() => ({}));
    const ids = new Map(paths.map((p, i) => [p, String(i)]));
    const affected = new Map(file ? impact(g, file).affected.map((x) => [x.path, x.distance]) : []);
    const size = { width: 186, height: 58 };
    for (const id of ids.values()) diagram.setNode(id, { ...size });
    const edges = g.edges
      .filter((e) => ids.has(e.source) && ids.has(e.target))
      .map((e, i) => {
        const source = ids.get(e.source)!,
          target = ids.get(e.target)!;
        diagram.setEdge(source, target);
        const color = group
          ? '#ff7888'
          : e.target === file
            ? '#f8a05e'
            : e.source === file
              ? '#54dcb1'
              : affected.has(e.source) && affected.has(e.target)
                ? '#dfc567'
                : '#637161';
        const label = e.kinds.join(', ') + ' × ' + e.occurrences;
        return {
          id: 'e' + i,
          source,
          target,
          ariaLabel: label,
          style: {
            stroke: color,
            strokeWidth: 2,
            strokeDasharray: e.kinds.every((k) => k === 'type-only') ? '6 4' : undefined,
          },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        };
      });
    // Avoid expensive crossing minimisation on dense user-supplied graphs.
    const grid = edges.length > 400 || paths.length > 100;
    const columns = Math.ceil(Math.sqrt(paths.length));
    if (!grid) dagre.layout(diagram);
    const nodes = paths.map((p, i) => {
      const id = String(i),
        { x, y } = grid
          ? { x: (i % columns) * 235, y: Math.floor(i / columns) * 110 }
          : diagram.node(id),
        depth = affected.get(p),
        dep = g.dependencies.get(file)?.has(p),
        cycle = g.circular.has(p);
      const role =
        p === file
          ? 'selected'
          : depth === 1
            ? 'direct'
            : depth
              ? 'indirect'
              : dep
                ? 'dependency'
                : 'other';
      const badges = [
        role === 'other' ? '' : role,
        dep && role !== 'dependency' ? 'dependency' : '',
        cycle ? 'cycle' : '',
      ].filter(Boolean);
      return {
        id,
        ...size,
        position: { x: x - size.width / 2, y: y - size.height / 2 },
        sourcePosition: vertical ? Position.Bottom : Position.Right,
        targetPosition: vertical ? Position.Top : Position.Left,
        ariaLabel: p,
        className: role + (cycle ? ' circular' : ''),
        data: {
          label: (
            <div title={p}>
              <code>
                <FileCode2 />
                {base(p)}
              </code>
              <em>{badges.join(' · ') || p.split('/').slice(0, -1).join('/') || 'root'}</em>
            </div>
          ),
        },
      };
    });
    return { nodes, edges };
  }, [g, file, paths, group, vertical]);
  return (
    <ReactFlow
      key={JSON.stringify([vertical, ...paths])}
      colorMode="dark"
      nodes={nodes}
      edges={edges}
      fitView
      fitViewOptions={{ padding: 0.08, maxZoom: 1.15 }}
      minZoom={0.015}
      maxZoom={2.5}
      nodesConnectable={false}
      nodesDraggable={false}
      elementsSelectable={false}
      panOnDrag={!preview}
      zoomOnScroll={!preview}
      zoomOnDoubleClick={!preview}
      nodesFocusable
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const node = (e.target as HTMLElement).closest<HTMLElement>('.react-flow__node');
        if (node?.dataset.id) {
          e.preventDefault();
          onSelect(paths[Number(node.dataset.id)]);
        }
      }}
      onNodeClick={(_, n) => onSelect(paths[Number(n.id)])}
      deleteKeyCode={null}
    >
      <Background color="#374034" gap={19} size={1.2} />
      {!preview && (
        <>
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => (n.className?.includes('selected') ? '#c3f568' : '#86947e')}
            style={{ width: 120, height: 78 }}
            maskColor="#090b0970"
          />
        </>
      )}
    </ReactFlow>
  );
}
