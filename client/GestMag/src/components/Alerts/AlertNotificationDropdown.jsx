import { useState, useEffect, useRef } from 'react';
import { fetchAlerts, resolveAlert, fetchUnresolvedCount } from '../../services/alertApi.js';

const AlertNotificationDropdown = ({ onAlertCountChange, onViewAll }) => {
  const [count, setCount] = useState(0);
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const dropdownRef = useRef(null);

  const loadCount = async () => {
    try {
      const data = await fetchUnresolvedCount();
      setCount(data.count);
      if (onAlertCountChange) onAlertCountChange(data.count);
    } catch {
      // silent
    }
  };

  const loadAlerts = async () => {
    try {
      const data = await fetchAlerts({ resolved: 'false', limit: 5 });
      setAlerts(data.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCount();
    const interval = setInterval(loadCount, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (open) {
      setLoading(true);
      loadAlerts();
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleResolve = async (id) => {
    try {
      await resolveAlert(id);
      setAlerts(prev => prev.filter(a => a.id !== id));
      setCount(prev => Math.max(0, prev - 1));
      if (onAlertCountChange) onAlertCountChange(Math.max(0, count - 1));
    } catch {
      // silent
    }
  };

  const getBadge = (a) => {
    if (a.quantite_actuelle === 0) return { label: 'Rupture', cls: 'nd-badge-out' };
    if (a.quantite_actuelle <= a.seuil_min) return { label: 'Stock bas', cls: 'nd-badge-low' };
    return { label: 'OK', cls: 'nd-badge-ok' };
  };

  return (
    <div className="nd-wrap" ref={dropdownRef}>
      <button className="alert-badge-btn" onClick={() => setOpen(o => !o)} title="Voir les alertes">
        <span className="alert-badge-icon">🔔</span>
        {count > 0 && <span className="alert-badge-count">{count > 99 ? '99+' : count}</span>}
      </button>

      {open && (
        <>
          <div className="nd-backdrop" onClick={() => setOpen(false)} />
          <div className="nd-dropdown">
            <div className="nd-header">
              <span>Notifications</span>
              <span className="nd-header-count">{count} non résolue(s)</span>
            </div>

            <div className="nd-body">
              {loading ? (
                <div className="nd-loading">Chargement...</div>
              ) : alerts.length === 0 ? (
                <div className="nd-empty">✅ Aucune alerte</div>
              ) : (
                alerts.map(a => {
                  const badge = getBadge(a);
                  return (
                    <div key={a.id} className="nd-item">
                      <div className="nd-item-info">
                        <div className="nd-item-name">{a.produit_nom}</div>
                        <div className="nd-item-detail">
                          Qté: <strong className={a.quantite_actuelle <= a.seuil_min ? 'nd-qty-warn' : ''}>
                            {a.quantite_actuelle}
                          </strong> / Seuil: {a.seuil_min}
                          <span className={`nd-item-badge ${badge.cls}`}>{badge.label}</span>
                        </div>
                      </div>
                      <button className="nd-resolve-btn" onClick={() => handleResolve(a.id)}>
                        ✓
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="nd-footer">
              <button className="nd-view-all" onClick={() => { setOpen(false); if (onViewAll) onViewAll(); }}>
                Voir tout →
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AlertNotificationDropdown;
