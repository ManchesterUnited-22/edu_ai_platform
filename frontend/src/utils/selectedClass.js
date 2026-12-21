const KEY = 'selectedClassId';

export const readSelectedClass = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const saveSelectedClass = (id) => {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* bỏ qua: chế độ riêng tư */
  }
};