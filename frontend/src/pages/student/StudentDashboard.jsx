import { useState } from 'react';
import { Link } from 'react-router-dom';
import SubjectShelf from '../../components/common/SubjectShelf.jsx';

export default function StudentDashboard() {
  const [classId, setClassId] = useState('');
  return (
    <>
      <h2>Tủ sách của em</h2>
      <SubjectShelf value={classId} onChange={setClassId} />
      {classId && (
                <div className="row" style={{ marginTop: 16, flexWrap: 'wrap', gap: 8 }}>
          {[
            ['/student/materials', 'Tài liệu'],
            ['/student/ask', 'Hỏi đáp'],
            ['/student/socratic', 'Giải từng bước'],
            ['/student/practice', 'Quiz'],
            ['/student/learning', 'Lộ trình học'],
            ['/student/progress', 'Tiến độ'],
            ['/student/review', 'Gợi ý ôn tập'],
          ].map(([to, label]) => (
            <Link key={to} className="btn btn-light" to={to}>{label}</Link>
          ))}
        </div>
      )}
    </>
  );
}