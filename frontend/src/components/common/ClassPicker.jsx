import { useEffect, useState } from 'react';
import { listClasses } from '../../api/classes.js';
import { errorMessage } from '../../api/client.js';
import { readSelectedClass, saveSelectedClass } from '../../utils/selectedClass.js';

export default function ClassPicker({ value, onChange }) {
  const [classes, setClasses] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    listClasses()
      .then((list) => {
        setClasses(list);
        if (list.length === 0) return;
        const saved = readSelectedClass();
        const initial = list.find((c) => c.id === saved) ?? list[0];
        onChange(initial.id);
      })
      .catch((err) => setError(errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (id) => {
    saveSelectedClass(id);
    onChange(id);
  };

  if (error) return <p className="error">{error}</p>;
  if (!classes) return <p>Đang tải môn học...</p>;
  if (classes.length === 0) return <p>Chưa có môn học nào.</p>;

  return (
    <label className="class-picker">
      Môn:{' '}
      <select value={value ?? ''} onChange={(e) => handleChange(e.target.value)}>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.subject}</option>
        ))}
      </select>
    </label>
  );
}