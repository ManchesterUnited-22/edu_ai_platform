import { NavLink } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import { useAuthStore } from '../../store/authStore.js';

const NAV = [
  { items: [['/student', 'Trang học', 'home', true]] },
  {
    title: 'Học',
    items: [
      ['/student/materials', 'Tài liệu', 'book'],
      ['/student/ask', 'Hỏi đáp', 'chat'],
      ['/student/socratic', 'Giải từng bước', 'steps'],
      ['/student/learning', 'Lộ trình học', 'topics'],
    ],
  },
  {
    title: 'Luyện tập',
    items: [['/student/practice', 'Quiz theo bài', 'pencil']],
  },
  {
    title: 'Theo dõi',
    items: [
      ['/student/progress', 'Tiến độ', 'chart'],
      ['/student/review', 'Gợi ý ôn tập', 'bulb'],
    ],
  },
];

// 5 mục chính hiện ở thanh dưới cùng trên điện thoại
const TABS = [
  ['/student', 'Trang học', 'home', true],
  ['/student/materials', 'Tài liệu', 'book'],
  ['/student/ask', 'Hỏi đáp', 'chat'],
  ['/student/practice', 'Luyện tập', 'pencil'],
  ['/student/progress', 'Tiến độ', 'chart'],
];

export default function Sidebar() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  return (
    <>
      <aside className="sidebar">
        <nav aria-label="Menu chính">
          {NAV.map((group, i) => (
            <div className="side-group" key={i}>
              {group.title && <div className="side-title">{group.title}</div>}
              {group.items.map(([to, label, icon, end]) => (
                <NavLink key={to} to={to} end={end} className="side-link">
                  <Icon name={icon} />
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-tip">
          <strong>Mẹo nhỏ</strong>
          <p>Tải tài liệu của em lên để hỏi đáp đúng theo bài đang học.</p>
          <NavLink to="/student/materials">Mở tài liệu →</NavLink>
        </div>
      </aside>

      <nav className="tabbar" aria-label="Menu nhanh">
        {TABS.map(([to, label, icon, end]) => (
          <NavLink key={to} to={to} end={end} className="tab">
            <Icon name={icon} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}