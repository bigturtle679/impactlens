import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
export default function Distribution({ dist }: { dist: Map<number, number> }) {
  return (
    <ResponsiveContainer width="100%" height={145}>
      <BarChart
        data={[...dist].sort(([a], [b]) => a - b).map(([imports, files]) => ({ imports, files }))}
      >
        <XAxis dataKey="imports" fontSize={11} />
        <YAxis width={30} allowDecimals={false} fontSize={11} />
        <Tooltip contentStyle={{ background: '#171720' }} cursor={{ fill: '#2e293d' }} />
        <Bar dataKey="files" fill="#9a73fa" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
