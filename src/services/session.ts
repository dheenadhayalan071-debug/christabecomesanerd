// Christa's student space does not need a password. An existing bearer token is
// still honoured so a protected teacher-review session keeps working.
const KEY = 'christa.session';
export const getToken = () => localStorage.getItem(KEY);
export const clearToken = () => localStorage.removeItem(KEY);
