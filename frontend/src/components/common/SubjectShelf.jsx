import { useEffect, useState } from 'react';
import { createClass, listClasses } from '../../api/classes.js';
import { errorMessage } from '../../api/client.js';
import { readSelectedClass, saveSelectedClass } from '../../utils/selectedClass.js';
export default function SubjectShelf({ value, onChange }) {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listClasses().then((items) => {
      setList(items);
      const saved = items.find((c) => c.id === readSelectedClass());
      if (saved) onChange(saved.id);
    }).catch((e) => setError(errorMessage(e)));
  }, []);

  const select = (id) => { saveSelectedClass(id); onChange(id); };

  const add = async (e) => {
    e.preventDefault();
    try {
      const c = await createClass(name);
      setList((l) => [c, ...l]);
      setName('');
      setError('');
      select(c.id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div style={{ width: '100%' }}>
      <form className="row" onSubmit={add}>
        <input style={{ maxWidth: 320 }} value={name} maxLength={80} required
          placeholder="Tên môn mới" onChange={(e) => setName(e.target.value)} />
        <button className="btn">+ Tạo môn</button>
      </form>
      {error && <p className="error">{error}</p>}
      <div className="tiles" style={{ margin: '18px 0' }}>
        {list.map((c) => (
          <button key={c.id} type="button" onClick={() => select(c.id)}
            className={c.id === value ? 'btn' : 'btn btn-light'}>
            📚 {c.name}
          </button>
        ))}
      </div>
      
    </div>
  );
}