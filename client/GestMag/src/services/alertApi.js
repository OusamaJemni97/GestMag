import { API_BASE } from './config.js';
const API = API_BASE;

const authHeaders = () => {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
};

export const fetchAlerts = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API}/alertes?${query}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const fetchUnresolvedCount = async () => {
  const res = await fetch(`${API}/alertes/unresolved-count`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const fetchLowStockProducts = async () => {
  const res = await fetch(`${API}/alertes/low-stock`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const resolveAlert = async (id) => {
  const res = await fetch(`${API}/alertes/${id}/resolve`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const resolveAllAlerts = async () => {
  const res = await fetch(`${API}/alertes/resolve-all`, {
    method: 'PUT',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
