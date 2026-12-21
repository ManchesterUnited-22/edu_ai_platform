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
        <div className="row" style={{ marginTop: 16 }}>
          <Link className="btn btn-light" to="/student/materials">Tài liệu</Link>
          <Link className="btn btn-light" to="/student/socratic">Giải từng bước</Link>
          <Link className="btn btn-light" to="/student/practice">Quiz</Link>
        </div>
      )}
    </>
  );
}