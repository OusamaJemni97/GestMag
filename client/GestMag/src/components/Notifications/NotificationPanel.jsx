import { useState, useEffect } from 'react';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../../services/notificationApi.js';
import '../../styles/Notification.css';

const typeIcons = {
  produit_cree: '🆕', produit_modifie: '✏️', produit_supprime: '🗑️',
  categorie_creee: '🆕', categorie_modifiee: '✏️', categorie_supprimee: '🗑️',
  fournisseur_cree: '🆕', fournisseur_modifie: '✏️', fournisseur_supprime: '🗑️',
  utilisateur_cree: '👤', utilisateur_modifie: '✏️', utilisateur_desactive: '🔴',
  demande_creee: '📋', demande_acceptee: '✅', demande_rejetee: '❌', demande_supprimee: '🗑️',
  stock_entre: '📥', stock_sorti: '📤',
  qr_genere: '📱', unite_scannee: '📷',
  alerte_resolue: '⚠️',
  profil_demande: '👤', profil_approuve: '✅', profil_rejete: '❌',
  unites_creees: '🏷️',
};

const defaultIcon = '🔔';

const typeFilters = [
  { value: '', label: 'الكل' },
  { value: 'produit_', label: 'المنتجات' },
  { value: 'categorie_', label: 'الفئات' },
  { value: 'fournisseur_', label: 'الموردين' },
  { value: 'utilisateur_', label: 'المستخدمين' },
  { value: 'demande_', label: 'الطلبات' },
  { value: 'stock_', label: 'المخزون' },
  { value: 'alerte_', label: 'التنبيهات' },
  { value: 'profil_', label: 'الملف الشخصي' },
  { value: 'qr_', label: 'QR' },
  { value: 'unite_', label: 'الوحدات' },
];

const NotificationPanel = () => {
  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async (p = 1, append = false) => {
    setLoading(true);
    try {
      const params = { limit: 30, page: p };
      if (filter) params.type = filter;
      const data = await fetchNotifications(params);
      const items = data.data || [];
      setNotifications(append ? [...notifications, ...items] : items);
      setHasMore(items.length === 30);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { setPage(1); load(1); }, [filter]);

  const loadMore = () => {
    const next = page + 1;
    setPage(next);
    load(next, true);
  };

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
  };

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <div className="notification-panel">
      <div className="notification-panel-header">
        <h2>الإشعارات</h2>
        {unreadCount > 0 && (
          <button className="mark-all-read-btn" onClick={handleMarkAllRead}>
            تعيين الكل مقروء ({unreadCount})
          </button>
        )}
      </div>

      <div className="notification-filter-bar">
        {typeFilters.map((f) => (
          <button
            key={f.value}
            className={`filter-btn${filter === f.value ? ' active' : ''}`}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="notification-panel-list">
        {notifications.length === 0 && !loading && (
          <div className="notification-empty">لا توجد إشعارات</div>
        )}
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`notification-item${n.read_at ? ' read' : ' unread'}`}
            onClick={() => !n.read_at && handleMarkRead(n.id)}
          >
            <span className="notification-icon">{typeIcons[n.type] || defaultIcon}</span>
            <div className="notification-content">
              <p className="notification-message">{n.message}</p>
              <span className="notification-type-badge">{n.type}</span>
              <span className="notification-time">
                {new Date(n.created_at).toLocaleString('fr-FR')}
              </span>
            </div>
          </div>
        ))}
        {loading && <div className="notification-loading">جاري التحميل...</div>}
        {hasMore && !loading && (
          <button className="load-more-btn" onClick={loadMore}>المزيد</button>
        )}
      </div>
    </div>
  );
};

export default NotificationPanel;
