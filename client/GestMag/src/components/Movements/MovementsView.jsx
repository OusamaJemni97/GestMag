import { useState, useEffect, useCallback } from 'react';
import MovementsFilters from './MovementsFilters.jsx';
import MovementsExportButtons from './MovementsExportButtons.jsx';
import { getSocket } from '../../services/socketClient.js';

const API = 'http://localhost:5000/api/gestionProduits';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const buildQuery = (filters) => {
  const params = new URLSearchParams();
  if (filters.produit_id) params.set('produit_id', filters.produit_id);
  if (filters.type) params.set('type', filters.type);
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  if (filters.page) params.set('page', filters.page);
  if (filters.limit) params.set('limit', filters.limit);
  return params.toString();
};

const MovementsView = ({ produits }) => {
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({
    produit_id: '',
    type: '',
    date_from: '',
    date_to: '',
    page: 1,
    limit: 50,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery(filters);
      const res = await fetch(`${API}/movements?${qs}`, { headers: authHeaders() });
      const d = await res.json();
      if (res.ok) {
        setMovements(d.data || []);
        setPagination(d.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 });
      } else {
        setError(d.message || 'Erreur chargement');
      }
    } catch {
      setError('Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  /* ── real-time updates via Socket.IO ── */
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onUpdate = () => { fetchMovements(); };
    socket.on('movement_created', onUpdate);
    socket.on('stock_updated', onUpdate);
    return () => {
      socket.off('movement_created', onUpdate);
      socket.off('stock_updated', onUpdate);
    };
  }, [fetchMovements]);

  const handleFilterChange = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const goToPage = (p) => {
    if (p < 1 || p > pagination.totalPages) return;
    setFilters(prev => ({ ...prev, page: p }));
  };

  const changeLimit = (e) => {
    setFilters(prev => ({ ...prev, limit: Number(e.target.value), page: 1 }));
  };

  const formatDate = (d) => {
    try {
      return new Date(d).toLocaleString('fr-FR');
    } catch {
      return d;
    }
  };

  const stats = {
    in: movements.filter(m => m.type === 'ENTREE').reduce((s, m) => s + m.quantite, 0),
    out: movements.filter(m => m.type === 'SORTIE').reduce((s, m) => s + m.quantite, 0),
  };

  return (
    <div className="movements-container">
      <div className="movements-header">
        <h3>📊 Historique des Mouvements de Stock</h3>
        <MovementsExportButtons filters={filters} />
      </div>

      <MovementsFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        produits={produits}
      />

      <div className="movements-stats">
        <span>📦 Total mouvements: <strong>{pagination.total}</strong></span>
        <span>📥 Entrées: <strong className="text-green">{stats.in}</strong></span>
        <span>📤 Sorties: <strong className="text-red">{stats.out}</strong></span>
      </div>

      <div className="pm-table-wrapper">
        {loading ? (
          <div className="pm-loader">
            <div className="pm-spinner" />
            <span>Chargement des mouvements…</span>
          </div>
        ) : error ? (
          <div className="pm-error">⚠ {error}</div>
        ) : (
          <table className="pm-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Type</th>
                <th className="col-center">Quantité</th>
                <th>Utilisateur</th>
              </tr>
            </thead>
            <tbody>
              {movements.map(m => (
                <tr key={m.id}>
                  <td>{formatDate(m.date_mouvement)}</td>
                  <td><strong>{m.prod_nom}</strong></td>
                  <td>
                    <span className={`mouv-badge ${m.type}`}>
                      {m.type === 'ENTREE' ? '📥 Entrée' : '📤 Sortie'}
                    </span>
                  </td>
                  <td className="col-center">{m.quantite}</td>
                  <td>{m.user_nom}</td>
                </tr>
              ))}
              {movements.length === 0 && (
                <tr>
                  <td colSpan="5" className="col-center">
                    <div className="pm-empty-state">
                      <span>🔍</span>
                      <p>Aucun mouvement trouvé</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="movements-pagination">
          <span>
            Page {pagination.page} / {pagination.totalPages}
            &nbsp;({pagination.total} résultats)
          </span>

          <div className="pag-buttons">
            <button
              disabled={pagination.page <= 1}
              onClick={() => goToPage(pagination.page - 1)}
            >
              ← Précédent
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => goToPage(pagination.page + 1)}
            >
              Suivant →
            </button>
          </div>

          <select value={pagination.limit} onChange={changeLimit}>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>
      )}
    </div>
  );
};

export default MovementsView;
