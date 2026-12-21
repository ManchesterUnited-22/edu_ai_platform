import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const day = (iso) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

/** attempts: progress.practice.recent, cũ nhất trước */
export default function ScoreChart({ attempts }) {
  const data = attempts.map((a) => ({ id: a.id, topic: a.topic ?? 'Quiz', date: day(a.submittedAt), score: Number(a.score ?? 0) }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -24 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="id" tickFormatter={(id) => data.find((d) => d.id === id)?.date} tick={{ fontSize: 12 }} />
        <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} />
        <Tooltip labelFormatter={(id) => {
          const d = data.find((x) => x.id === id);
          return d ? `${d.topic}, ngày ${d.date}` : '';
        }} />
        <ReferenceLine y={7} stroke="#16794f" strokeDasharray="6 4" label={{ value: 'Mốc đạt 7', position: 'insideBottomRight', fontSize: 12 }} />
        <Line dataKey="score" name="Điểm" stroke="#3447e0" strokeWidth={3} dot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}