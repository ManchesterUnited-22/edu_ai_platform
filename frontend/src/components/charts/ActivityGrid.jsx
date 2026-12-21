/** days: progress.activity.days, 28 ngày, cũ nhất trước */
export default function ActivityGrid({ days }) {
  return (
    <ol className="activity">
      {days.map(({ date, count }) => {
        const [, month, day] = date.split('-');
        const label = `${day}/${month}: ${count} quiz`;
        return (
          <li key={date} className={`lv${Math.min(count, 3)}`} title={label} aria-label={label}>
            <span>{day}/{month}</span>
            <strong>{count || ''}</strong>
          </li>
        );
      })}
    </ol>
  );
}