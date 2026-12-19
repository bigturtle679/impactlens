import { impact, type Graph } from '../../shared/graph.ts';
export function Score({ g, file }: { g: Graph; file: string }) {
  const r = impact(g, file);
  return (
    <div className="score">
      <small>Structural impact</small>
      <div className="rating">
        <b>{r.score}</b>/100 <span>{r.classification}</span>
      </div>
      <div className="meter">
        <i style={{ width: r.score + '%' }} />
      </div>
      {['Direct exposure', 'Total exposure', 'Circular membership'].map((label, i) => (
        <div key={label} className="pair">
          {label}
          <b>+{r.factors[i].toFixed(1)}</b>
        </div>
      ))}
      <p>
        {r.direct} direct · {r.indirect} indirect
        <br />
        {r.percentage.toFixed(1)}% affected · {r.maximumDistance} hop
        {r.maximumDistance === 1 ? '' : 's'}
      </p>
    </div>
  );
}
