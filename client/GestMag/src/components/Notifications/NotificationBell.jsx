import { useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchUnreadNotificationCount,
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  fetchUnresolvedAlertCount,
  fetchAlerts,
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

const typeToPage = (type) => {
  if (!type) return 'Notifications';
  if (type.startsWith('produit_') || type.startsWith('unite_')) return 'Produits';
  if (type.startsWith('categorie_')) return 'Catégories';
  if (type.startsWith('fournisseur_')) return 'Fournisseurs';
  if (type.startsWith('utilisateur_')) return 'Utilisateurs';
  if (type.startsWith('demande_')) return 'Demande Produit';
  if (type.startsWith('stock_entre')) return 'Bons de Réception';
  if (type.startsWith('stock_sorti')) return 'Produits';
  if (type.startsWith('qr_')) return 'Tracking';
  if (type.startsWith('profil_')) return 'Compte';
  return 'Notifications';
};

const NotificationBell = ({ onNavigate }) => {
  const [totalCount, setTotalCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);
  const openRef = useRef(false);

  const loadCount = async () => {
    try {
      const [notifData, alertData] = await Promise.all([
        fetchUnreadNotificationCount(),
        fetchUnresolvedAlertCount(),
      ]);
      setTotalCount((notifData.count || 0) + (alertData.count || 0));
    } catch { /* ignore */ }
  };

  const loadList = async () => {
    try {
      const [notifData, alertData] = await Promise.all([
        fetchNotifications({ limit: 5 }),
        fetchAlerts({ resolved: 'false', limit: 5 }),
      ]);

      const notifications = (notifData.data || []).map(n => ({
        id: `notif_${n.id}`,
        type: n.type,
        message: n.message,
        created_at: n.created_at,
        read_at: n.read_at,
        icon: typeIcons[n.type] || defaultIcon,
        kind: 'notification',
      }));

      const alerts = (alertData.data || []).map(a => ({
        id: `alert_${a.id}`,
        type: 'alert',
        message: a.message,
        created_at: a.created_at,
        read_at: a.resolved ? a.resolved_at : null,
        icon: '⚠️',
        kind: 'alert',
      }));

      const merged = [...notifications, ...alerts]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 10);

      setItems(merged);
      setTotalCount(
        (notifData.total || 0) + (alertData.total || 0)
      );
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

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => {
    if (open) loadList();
  }, [open]);

  const handleItemClick = async (item) => {
    try {
      if (!item.read_at) {
        const realId = item.id.replace(/^(notif|alert)_/, '');
        if (item.id.startsWith('notif_')) {
          await markNotificationRead(realId);
        }
        await Promise.all([loadList(), loadCount()]);
      }
    } catch (e) {
      console.error('Erreur marquage notification:', e);
    }
    const page = item.kind === 'alert' ? 'Notifications' : typeToPage(item.type);
    setOpen(false);
    if (onNavigate) onNavigate(page);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    await Promise.all([loadList(), loadCount()]);
    setOpen(false);
    if (onNavigate) onNavigate('Notifications');
  };

  return (
    <div className="notification-bell-wrapper" ref={ref}>
      <button className="notification-bell" onClick={() => setOpen(!open)}>
        🔔{totalCount > 0 && <span className="notification-badge">{totalCount > 99 ? '99+' : totalCount}</span>}
      </button>
      {open && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-header">
            <span>Notifications</span>
            {totalCount > 0 && (
              <button className="mark-all-read-btn" onClick={handleMarkAllRead}>
                Tout marquer lu
              </button>
            )}
          </div>
          <div className="notification-dropdown-list">
            {items.length === 0 ? (
              <div className="notification-empty">Aucune notification</div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`notification-item ${item.kind === 'alert' ? 'alert-item' : ''}${item.read_at ? ' read' : ' unread'}`}
                  onClick={() => handleItemClick(item)}
                >
                  <span className={`notification-icon ${item.kind === 'alert' ? 'alert-icon' : ''}`}>
                    {item.icon}
                  </span>
                  <div className="notification-content">
                    <p className="notification-message">{item.message}</p>
                    <span className="notification-time">
                      {new Date(item.created_at).toLocaleString('fr-FR')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
          {items.length > 0 && (
            <div className="notification-dropdown-footer">
              <button className="view-all-btn" onClick={() => { setOpen(false); if (onNavigate) onNavigate('Notifications'); }}>
                Voir toutes les notifications →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
