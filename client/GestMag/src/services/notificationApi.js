import { API_BASE } from './config.js';
const API = API_BASE;

const authHeaders = () => {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
};

export const fetchNotifications = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API}/notifications?${query}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const fetchUnreadNotificationCount = async () => {
  const res = await fetch(`${API}/notifications/unread-count`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const markNotificationRead = async (id) => {
  const res = await fetch(`${API}/notifications/${id}/read`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const markAllNotificationsRead = async () => {
  const res = await fetch(`${API}/notifications/read-all`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/* ── Alertes API ── */
export const fetchUnresolvedAlertCount = async () => {
  const res = await fetch(`${API}/alertes/unresolved-count`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const fetchAlerts = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API}/alertes?${query}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
