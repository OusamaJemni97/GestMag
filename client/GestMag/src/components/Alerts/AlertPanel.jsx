import { useState, useEffect } from 'react';
import {
  fetchAlerts,
  resolveAlert,
  resolveAllAlerts,
} from '../../services/alertApi.js';

const AlertPanel = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showResolved, setShowResolved] = useState(false);
  const [error, setError] = useState('');

  const loadAlerts = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAlerts({
        page,
        limit: 20,
        ...(showResolved ? { resolved: 'true' } : { resolved: 'false' }),
      });
      setAlerts(data.data || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (e) {
      setError('Erreur lors du chargement des alertes');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAlerts(); }, [page, showResolved]);

  const handleResolve = async (id) => {
    try {
      await resolveAlert(id);
      loadAlerts();
    } catch {
      setError('Erreur lors de la résolution');
    }
  };

  const handleResolveAll = async () => {
    try {
      await resolveAllAlerts();
      loadAlerts();
    } catch {
      setError('Erreur lors de la résolution');
    }
  };

  const getStatusBadge = (a) => {
    if (a.quantite_actuelle === 0) return { label: 'Rupture', cls: 'alert-badge-out' };
    if (a.quantite_actuelle <= a.seuil_min) return { label: 'Stock bas', cls: 'alert-badge-low' };
    return { label: 'Résolu', cls: 'alert-badge-ok' };
  };

  return (
    <div className="alert-panel">
      <div className="alert-panel-header">
        <h2>Alertes Stock</h2>
        <div className="alert-panel-actions">
          <button
            className={`alert-toggle ${!showResolved ? 'active' : ''}`}
            onClick={() => { setShowResolved(false); setPage(1); }}
          >
            Non résolues
          </button>
          <button
            className={`alert-toggle ${showResolved ? 'active' : ''}`}
            onClick={() => { setShowResolved(true); setPage(1); }}
          >
            Résolues
          </button>
          {!showResolved && alerts.length > 0 && (
            <button className="alert-resolve-all-btn" onClick={handleResolveAll}>
              Tout résoudre
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="alert-loading">Chargement...</div>
      ) : alerts.length === 0 ? (
        <div className="alert-empty">
          {showResolved ? 'Aucune alerte résolue' : '✅ Aucune alerte en cours'}
        </div>
      ) : (
        <>
          <div className="alert-table-wrap">
            <table className="alert-table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Quantité</th>
                  <th>Seuil Min</th>
                  <th>Statut</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => {
                  const badge = getStatusBadge(a);
                  return (
                    <tr key={a.id} className={a.resolved ? 'alert-row-resolved' : ''}>
                      <td>
                        <strong>{a.produit_nom}</strong>
                        {a.produit_code && <span className="alert-code">{a.produit_code}</span>}
                      </td>
                      <td className={`alert-qty ${a.quantite_actuelle <= a.seuil_min ? 'alert-qty-warn' : ''}`}>
                        {a.quantite_actuelle}
                      </td>
                      <td>{a.seuil_min}</td>
                      <td>
                        <span className={`alert-status-badge ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="alert-date">
                        {new Date(a.created_at).toLocaleDateString('fr-FR', {
                          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td>
                        {!a.resolved && (
                          <button
                            className="alert-resolve-btn"
                            onClick={() => handleResolve(a.id)}
                          >
                            Résoudre
                          </button>
                        )}
                        {a.resolved && <span className="alert-resolved-label">✓ Résolu</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="alert-pagination">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                ← Précédent
              </button>
              <span>Page {page} / {totalPages}</span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Suivant →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AlertPanel;
