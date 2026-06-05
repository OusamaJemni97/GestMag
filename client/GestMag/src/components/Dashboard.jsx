import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import '../styles/Dashboard.css';
import UsersManagement from './UsersManagement.jsx';
import ProduitsManagement from './ProduitsManagement.jsx';
import ProfilePage from './ProfilePage.jsx';

import CategoriesManagement from './CategoriesManagement.jsx';
import FournisseursManagement from './FournisseursManagement.jsx';
import BonReceptionManagement from './BonReceptionManagement.jsx';
import ProductTracking from './ProductTracking.jsx';
import HandoverManagement from './HandoverManagement.jsx';
import DemandeProduit from './DemandeProduit.jsx';
import AlertNotificationDropdown from './Alerts/AlertNotificationDropdown.jsx';
import AlertBanner from './Alerts/AlertBanner.jsx';
import AlertPanel from './Alerts/AlertPanel.jsx';
import AIChat from './AIChat.jsx';
import NotificationBell from './Notifications/NotificationBell.jsx';
import NotificationPanel from './Notifications/NotificationPanel.jsx';

/* ─────────────────────────────── helpers ──────────────────────────────── */
const API = 'http://localhost:5000/api';

const authFetch = async (url, token) => {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/* ─────────────────────────── circular progress ─────────────────────────── */
const CircleProgress = ({ pct, color, label }) => {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="circle-wrap">
      <svg width="90" height="90" viewBox="0 0 90 90">
        <circle cx="45" cy="45" r={r} fill="none" stroke="#e8e8f0" strokeWidth="8" />
        <circle
          cx="45" cy="45" r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 45 45)"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
        <text x="45" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill={color}>
          {pct}%
        </text>
      </svg>
      <span className="circle-label">{label}</span>
    </div>
  );
};

  /* ─────────────────────────── custom tooltip ─────────────────────────── */
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        <p className="ct-label">{label}</p>
        {payload.map((p) => (
          <p key={p.dataKey} style={{ color: p.color }}>
            {p.name}: {p.value.toLocaleString()}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

/* ═══════════════════════════ DASHBOARD ═══════════════════════════ */
const Dashboard = () => {
  const navigate = useNavigate();
  // State for user, statistics, and product data
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({ totalProduits: 0, totalUsers: 0, activeUsers: 0, totalCategories: 0 });
  const [produits, setProduits] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true); // Initial loading state
  const [sidebarOpen, setSidebarOpen] = useState(true); // Sidebar state (open/closed)
  const [activeNav, setActiveNav] = useState('Dashboard'); // Active navigation item
  const [alertCount, setAlertCount] = useState(0); // Unresolved alert count

  /* ── Navigation items ── */
  const navItems = [
    { label: 'Dashboard', icon: '▣' },
    { label: 'Produits',  icon: '📦' },
    { label: 'Catégories', icon: '📁' },
    { label: 'Fournisseurs', icon: '🤝' },
    { label: 'Bons de Réception', icon: '📥' },
    { label: 'Tracking',      icon: '🔍' },
    { label: 'Remise',      icon: '📤' },
    { label: 'Demande Produit', icon: '📋' },
    { label: 'Utilisateurs', icon: '👥' },
    { label: 'Alertes', icon: '🔔' },
    { label: 'الإشعارات', icon: '🔔' },
    { label: 'Calendrier', icon: '📅' },
    { label: 'Paramètres', icon: '⚙️' },
    { label: 'Compte',    icon: '👤' },
  ];


  const growthData = [
    { month: 'Jan', a: 40, b: 65 },
    { month: 'Fév', a: 55, b: 80 },
    { month: 'Mar', a: 70, b: 50 },
    { month: 'Avr', a: 45, b: 90 },
    { month: 'Mai', a: 85, b: 60 },
    { month: 'Juin', a: 60, b: 75 },
    { month: 'Juil', a: 90, b: 40 },
  ];

  /* ────────────────── Data fetching ────────────────── */
  const loadDashboard = useCallback(async (showLoading = true) => {
    const token = localStorage.getItem('accessToken');
    if (!token) { navigate('/login'); return; }

    try {
      if (showLoading) setLoading(true);
      const meData = await authFetch(`${API}/auth/me`, token);
      setUser(meData.user);

      const prodData = await authFetch(`${API}/gestionProduits/produits`, token);
      const list = prodData.data || [];
      setProduits(list);

      let users = [];
      let active = 0;
      if (meData.user?.roles?.includes('administrateur')) {
        try {
          const userData = await authFetch(`${API}/gestionUsers/users`, token);
          users = userData.data || [];
          active = users.filter(u => u.statut === 'ACTIF').length;
        } catch (e) {
          console.warn('Could not fetch users for dashboard:', e);
        }
      }

      const catData = await authFetch(`${API}/categories`, token);
      const cats = catData.data || [];
      setCategories(cats);

      setStats({
        totalProduits: list.length,
        totalUsers: users.length,
        activeUsers: active,
        totalCategories: cats.length,
      });
    } catch (e) {
      console.error('Dashboard load error:', e);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [navigate]);

  /* Initial load */
  useEffect(() => { loadDashboard(true); }, [loadDashboard]);

  /* ── real-time updates via Socket.IO ── */
  useEffect(() => {
    const initSocket = async () => {
      try {
        const { getSocket, connectSocket } = await import('../services/socketClient.js');
        const socket = connectSocket();

        socket.on('stock_updated', () => { loadDashboard(false); });
        socket.on('movement_created', () => { loadDashboard(false); });
        socket.on('demande_updated', () => { loadDashboard(false); });
        socket.on('new_low_stock_alert', () => { loadDashboard(false); });
      } catch (e) {
        console.warn('Socket.IO non disponible:', e.message);
      }
    };
    initSocket();
  }, [loadDashboard]);

  // Logout and clear tokens
  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    navigate('/login');
  };

  /* ── top products by quantity ── */
  const topProduits = [...produits]
    .sort((a, b) => (b.quantite || 0) - (a.quantite || 0))
    .slice(0, 5);

  /* ── stock status rings (logic updated) ── */
  const outStock  = produits.filter(p => p.quantite < p.seuil_min).length;
  const lowStock  = produits.filter(p => p.quantite >= p.seuil_min && p.quantite <= (3 * p.seuil_min)).length;
  const inStock   = produits.filter(p => p.quantite > (3 * p.seuil_min)).length;
  const total     = produits.length || 1;
  const inPct     = Math.round((inStock / total) * 100);
  const lowPct    = Math.round((lowStock / total) * 100);
  const outPct    = Math.round((outStock / total) * 100);

  /* ── recent users (last 5) ── */
  const [recentUsers, setRecentUsers] = useState([]);
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    authFetch(`${API}/gestionUsers/users`, token)
      .then(d => setRecentUsers((d.data || []).slice(0, 5)))
      .catch(() => {});
  }, []);
  /* ── chart data: Volume par catégorie ── */
  const chartData = categories.map(c => {
    const totalQty = produits
      .filter(p => String(p.categorie_id) === String(c.id))
      .reduce((sum, p) => sum + (Number(p.quantite) || 0), 0);
    return {
      name: (c.nom || '').split(' (')[0],
      qty: totalQty
    };
  }).filter(d => d.qty > 0 || categories.length <= 5); // Show all if few categories, or only those with stock

  /* ─────────────────────── render ─────────────────────── */
  if (loading) {
    return (
      <div className="dash-loader">
        <div className="dash-spinner" />
        <p>Chargement du tableau de bord…</p>
      </div>
    );
  }

  return (
    <div className="dash-root">

      {/* ══════════════ SIDEBAR ══════════════ */}
      <aside className={`dash-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-logo">
          <span className="logo-icon">⟳</span>
          {sidebarOpen && <span className="logo-text">GestMag</span>}
        </div>

        <nav className="sidebar-nav">
          <p className="nav-section-label">{sidebarOpen ? 'Menu' : ''}</p>
          {navItems
            .filter(item => {
              // 'Demande Produit' visible uniquement pour responsable_departement
              if (item.label === 'Demande Produit') {
                return user?.roles?.includes('responsable_departement');
              }
              // Only admins can see the 'Utilisateurs' module
              if (item.label === 'Utilisateurs') {
                return user?.roles?.includes('administrateur');
              }
              // Only Store Managers and Admins can see 'Catégories'
              if (item.label === 'Catégories') {
                return user?.roles?.includes('gestionnaire_magasin') || user?.roles?.includes('administrateur');
              }
              // Alertes visible seulement pour admin et gestionnaire
              if (item.label === 'Alertes') {
                return user?.roles?.includes('administrateur') || user?.roles?.includes('gestionnaire_magasin');
              }
              // Responsable département ne voit que 'Demande Produit', 'الإشعارات' et 'Compte'
              if (user?.roles?.includes('responsable_departement')) {
                return ['Demande Produit', 'الإشعارات', 'Compte'].includes(item.label);
              }
              return true;
            })
            .map(item => (
              <button
                key={item.label}
                className={`nav-item ${activeNav === item.label ? 'active' : ''}`}
                onClick={() => setActiveNav(item.label)}
              >
                <span className="nav-icon">
                  {item.icon}
                  {item.label === 'Alertes' && alertCount > 0 && (
                    <span className="nav-alert-count">{alertCount}</span>
                  )}
                </span>
                {sidebarOpen && (
                  <span className="nav-label">
                    {item.label}
                    {item.label === 'Alertes' && alertCount > 0 && (
                      <span className="nav-alert-count-label">({alertCount})</span>
                    )}
                  </span>
                )}
              </button>
            ))}
        </nav>
      </aside>

      {/* ══════════════ MAIN ══════════════ */}
      <div className="dash-main">

        {/* ── TOPBAR ── */}
        <header className="dash-topbar">
          <button className="topbar-menu-btn" onClick={() => setSidebarOpen(o => !o)}>
            <span /><span /><span />
          </button>

          <div className="topbar-right">
            <AlertNotificationDropdown
              onAlertCountChange={setAlertCount}
              onViewAll={() => setActiveNav('Alertes')}
            />
            <NotificationBell />
            <div className="topbar-user">
              <div className="user-avatar">{user?.nom?.[0]?.toUpperCase() || 'U'}</div>
              <span className="user-name">{user?.nom} {user?.prenom}</span>
            </div>
            <button className="logout-btn" onClick={handleLogout}>
              Déconnexion
            </button>
          </div>
        </header>

        {/* ── Dynamic content based on selection ── */}
        <div className="dash-content">

          {/* Display UsersManagement on choice */}
          {activeNav === 'Utilisateurs' && <UsersManagement />}

          {/* Display ProduitsManagement on choice */}
          {activeNav === 'Produits' && <ProduitsManagement />}

          {/* Display CategoriesManagement on choice */}
          {activeNav === 'Catégories' && <CategoriesManagement />}

          {/* Display FournisseursManagement on choice */}
          {activeNav === 'Fournisseurs' && <FournisseursManagement />}


          {/* Display BonReceptionManagement on choice */}
          {activeNav === 'Bons de Réception' && <BonReceptionManagement />}

          {/* Display ProductTracking on choice */}
          {activeNav === 'Tracking' && <ProductTracking />}

          {/* Display HandoverManagement on choice */}
          {activeNav === 'Remise' && <HandoverManagement />}

          {/* Display DemandeProduit on choice */}
          {activeNav === 'Demande Produit' && <DemandeProduit />}

          {/* Display ProfilePage on choice (Compte) */}
          {activeNav === 'Compte' && <ProfilePage currentUser={user} />}

          {/* Display AlertPanel on choice */}
          {activeNav === 'Alertes' && <AlertPanel />}

          {activeNav === 'الإشعارات' && <NotificationPanel />}

          {activeNav === 'Dashboard' && (
            <>
              {/* ── Alert Banner ── */}
              <AlertBanner onViewAlerts={() => setActiveNav('Alertes')} />

              {/* ── Stat cards row ── */}
              <div className="stat-cards">
            <div className="stat-card">
              <p className="stat-title">Total Produits</p>
              <p className="stat-value">{stats.totalProduits}</p>
            </div>
            {user?.roles?.includes('gestionnaire_magasin') && (
              <div className="stat-card">
                <p className="stat-title">Unités Catégories</p>
                <p className="stat-value accent-purple">{stats.totalCategories}</p>
              </div>
            )}
            {user?.roles?.includes('administrateur') && (
              <div className="stat-card">
                <p className="stat-title">Utilisateurs Actifs</p>
                <p className="stat-value accent-pink">{stats.activeUsers}</p>
              </div>
            )}
          </div>

          {/* ── CHARTS ROW ── */}
          <div className="charts-row">

            {/* Area chart */}
            {/* Stock quantity chart instead of value */}
            <div className="chart-card">
              <h3 className="card-title">Volume de Stock par Catégorie</h3>
              <div style={{ width: '100%', height: '220px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                    <XAxis 
                      dataKey="name" 
                      tick={{ fontSize: 10, fill: '#6b7280' }} 
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      tick={{ fontSize: 10, fill: '#6b7280' }} 
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Bar dataKey="qty" name="Quantité" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top products */}
            <div className="chart-card narrow">
              <h3 className="card-title">Top Produits (Qté)</h3>
              <div className="top-produits-list">
                {topProduits.map((p) => (
                  <div key={p.id} className="top-produit-row">
                    <span className="tp-code">#{String(p.id).padStart(5, '0')}</span>
                    <span className="tp-name">{p.nom}</span>
                    <span className="tp-badge">{p.quantite} un.</span>
                  </div>
                ))}
                {topProduits.length === 0 && (
                  <p className="empty-msg">Aucun produit</p>
                )}
              </div>

              <h3 className="card-title" style={{ marginTop: '18px' }}>Croissance</h3>
              <ResponsiveContainer width="100%" height={100}>
                <BarChart data={growthData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <Bar dataKey="a" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="b" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                  <XAxis dataKey="month" tick={{ fontSize: 9 }} />
                  <Tooltip />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── BOTTOM ROW ── */}
          <div className="bottom-row">

            {/* Stock status rings */}
            <div className="card rings-card">
              <h3 className="card-title">État du Stock</h3>
              <div className="rings-row">
                <CircleProgress pct={inPct}  color="#6366f1" label="En stock" />
                <CircleProgress pct={lowPct} color="#f59e0b" label="Stock bas" />
                <CircleProgress pct={outPct} color="#ef4444" label="Rupture" />
              </div>
            </div>

            {/* Recent users */}
            <div className="card messages-card">
              <h3 className="card-title">Utilisateurs récents</h3>
              <div className="messages-list">
                {recentUsers.map(u => (
                  <div key={u.id} className="message-row">
                    <div className="msg-avatar">{u.nom?.[0]?.toUpperCase()}</div>
                    <div className="msg-body">
                      <span className="msg-name">{u.nom} {u.prenom}</span>
                      <span className={`msg-tag ${u.statut === 'ACTIF' ? 'tag-actif' : 'tag-inactif'}`}>
                        {u.statut}
                      </span>
                    </div>
                    <span className="msg-role">{u.roles || '—'}</span>
                  </div>
                ))}
                {recentUsers.length === 0 && <p className="empty-msg">Aucun utilisateur</p>}
              </div>
            </div>

          </div>
          </>
          )}
        </div>
      </div>

      {/* ══════════════ AI CHAT FLOATING WIDGET ══════════════ */}
      <AIChat />
    </div>
  );
};

export default Dashboard;