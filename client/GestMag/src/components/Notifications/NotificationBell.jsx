import { useState, useEffect, useRef } from 'react';
import {
  fetchUnreadNotificationCount,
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

const NotificationBell = () => {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const ref = useRef(null);
  const openRef = useRef(false);

  const loadCount = async () => {
    try {
      const data = await fetchUnreadNotificationCount();
      setUnread(data.count);
    } catch { /* ignore */ }
  };

  const loadList = async () => {
    try {
      const data = await fetchNotifications({ limit: 8 });
      setNotifications(data.data || []);
      setUnread(data.total || 0);
    } catch { /* ignore */ }
  };

  useEffect(() => { loadCount(); const iv = setInterval(loadCount, 30000); return () => clearInterval(iv); }, []);

  useEffect(() => {
    const initSocket = async () => {
      try {
        const { getSocket, connectSocket } = await import('../../services/socketClient.js');
        const socket = connectSocket();
        socket.on('new_notification', () => {
          loadCount();
          if (openRef.current) loadList();
        });
      } catch { /* ignore */ }
    };
    initSocket();
  }, []);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const initSocket = async () => {
      try {
        const { getSocket, connectSocket } = await import('../../services/socketClient.js');
        const socket = connectSocket();
        socket.on('new_notification', () => {
          loadCount();
          if (open) loadList();
        });
      } catch { /* ignore */ }
    };
    initSocket();
  }, []);

  useEffect(() => { openRef.current = open; }, [open]);

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    loadList();
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications([]);
    setUnread(0);
  };

  return (
    <div className="notification-bell-wrapper" ref={ref}>
      <button className="notification-bell" onClick={() => setOpen(!open)}>
        🔔{unread > 0 && <span className="notification-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-header">
            <span>الإشعارات</span>
            {unread > 0 && (
              <button className="mark-all-read-btn" onClick={handleMarkAllRead}>
                تعيين الكل مقروء
              </button>
            )}
          </div>
          <div className="notification-dropdown-list">
            {notifications.length === 0 ? (
              <div className="notification-empty">لا توجد إشعارات</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`notification-item${n.read_at ? ' read' : ' unread'}`}
                  onClick={() => !n.read_at && handleMarkRead(n.id)}
                >
                  <span className="notification-icon">{typeIcons[n.type] || defaultIcon}</span>
                  <div className="notification-content">
                    <p className="notification-message">{n.message}</p>
                    <span className="notification-time">
                      {new Date(n.created_at).toLocaleString('fr-FR')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
