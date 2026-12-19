import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, Rectangle } from 'recharts';
type Props = {
  dist: Map<number, number>;
  selected: number | null;
  onPick: (value: number | null) => void;
};
export default function Distribution({ dist, selected, onPick }: Props) {
  const data = [...dist].sort(([a], [b]) => a - b).map(([imports, files]) => ({ imports, files }));
  function toggle(n: number) {
    onPick(n === selected ? null : n);
  }
  return (
    <>
      <ResponsiveContainer width="100%" height={145}>
        <BarChart data={data}>
          <XAxis dataKey="imports" fontSize={11} stroke="#b2b8aa" />
          <YAxis width={30} allowDecimals={false} fontSize={11} stroke="#b2b8aa" />
          <Tooltip
            contentStyle={{ background: '#191e16', borderColor: '#424a39', borderRadius: 8 }}
            cursor={{ fill: '#29311f' }}
            labelFormatter={(n) => n + ' outgoing'}
          />
          <Bar
            dataKey="files"
            cursor="pointer"
            onClick={(_, index) => toggle(data[index].imports)}
            shape={(props) => (
              <Rectangle
                {...props}
                radius={[4, 4, 0, 0]}
                fill={
                  selected === null || selected === props.payload.imports ? '#bce96a' : '#535f41'
                }
              />
            )}
          />
        </BarChart>
      </ResponsiveContainer>
      <select
        aria-label="Filter ranking by outgoing imports"
        value={selected ?? ''}
        onChange={(e) => onPick(e.target.value === '' ? null : Number(e.target.value))}
      >
        <option value="">All import counts</option>
        {data.map((x) => (
          <option key={x.imports} value={x.imports}>
            {x.imports} outgoing · {x.files} files
          </option>
        ))}
      </select>
    </>
  );
}
