import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

// Nút quay lại dùng chung: truyền `to` để chuyển trang, hoặc `onClick` để đóng màn hình con
export default function BackLink({ to, onClick, children = 'Quay lại' }) {
  const content = (
    <>
      <Icon name="back" />
      {children}
    </>
  );
  return to ? (
    <Link to={to} className="back-link">{content}</Link>
  ) : (
    <button type="button" className="back-link" onClick={onClick}>{content}</button>
  );
}