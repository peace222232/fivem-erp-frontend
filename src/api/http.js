import axios from 'axios';
import { storedBranch, storeBranch } from '@/lib/branch';

export const TOKEN_KEY = 'fivem_token';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Which branch's data this tab works with (set on the Select Branch screen).
  const branch = storedBranch();
  if (branch) config.headers['X-Branch'] = branch;
  return config;
});

// On an expired / invalid session, clear it and send the user to login.
http.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.pathname !== '/login') window.location.assign('/login');
    } else if (err.response?.data?.details === 'CHOOSE_BRANCH') {
      // No branch chosen in this tab, or no longer allowed into it: choose again.
      storeBranch('');
      if (window.location.pathname !== '/select-branch') window.location.assign('/select-branch');
    }
    return Promise.reject(err);
  }
);

/** Standard CRUD calls for a master resource, e.g. resource('clients'). */
export const resource = (path) => ({
  list: (params) => http.get(`/${path}`, { params }).then((r) => r.data),
  get: (id) => http.get(`/${path}/${id}`).then((r) => r.data),
  create: (data) => http.post(`/${path}`, data).then((r) => r.data),
  update: (id, data) => http.put(`/${path}/${id}`, data).then((r) => r.data),
  remove: (id) => http.delete(`/${path}/${id}`).then((r) => r.data),
  resetPassword: (id, password) => http.put(`/${path}/${id}/reset-password`, { password }).then((r) => r.data),
});

export default http;
