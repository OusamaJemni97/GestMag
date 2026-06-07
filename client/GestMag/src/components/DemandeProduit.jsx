import { useState, useEffect, useCallback } from 'react';
import '../styles/DemandeProduit.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE;

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const emptyItem = () => ({ produit_id: '', quantite: 1 });

const DemandeProduit = () => {
  const [userRoles, setUserRoles] = useState([]);
  const [produits, setProduits] = useState([]);
  const [demandes, setDemandes] = useState([]);
  const [demandeurs, setDemandeurs] = useState([]);
  const [loadingProduits, setLoadingProduits] = useState(true);
  const [loadingDemandes, setLoadingDemandes] = useState(false);

  const [items, setItems] = useState([emptyItem()]);
  const [justification, setJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const [filters, setFilters] = useState({
    statut: '',
    date_from: '',
    date_to: '',
    search: '',
    demandeur_id: '',
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });

  const isAdmin = userRoles.some(r => ['administrateur', 'gestionnaire_magasin'].includes(r));

  // Load user roles from localStorage token
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserRoles(payload.roles || []);
      } catch {
        fetch(`${API}/auth/me`, { headers: authHeaders() })
          .then(r => r.json())
          .then(d => { if (d.success) setUserRoles(d.user?.roles || []); })
          .catch(() => {});
      }
    }
  }, []);

  const fetchDemandes = useCallback(async (page = 1) => {
    setLoadingDemandes(true);
    try {
      const params = new URLSearchParams();
      if (filters.statut) params.set('statut', filters.statut);
      if (filters.date_from) params.set('date_from', filters.date_from);
      if (filters.date_to) params.set('date_to', filters.date_to);
      if (filters.search) params.set('search', filters.search);
      if (filters.demandeur_id && isAdmin) params.set('demandeur_id', filters.demandeur_id);
      params.set('page', page);
      params.set('limit', pagination.limit);

      const endpoint = isAdmin ? `${API}/demandes?${params}` : `${API}/demandes/mes?${params}`;
      const res = await fetch(endpoint, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) {
        setDemandes(data.data || []);
        setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      }
    } catch {
      setMessage({ type: 'error', text: 'Erreur de chargement des demandes' });
    } finally {
      setLoadingDemandes(false);
    }
  }, [filters, isAdmin, pagination.limit]);

  const fetchDemandeurs = useCallback(async () => {
    try {
      const res = await fetch(`${API}/demandes/demandeurs`, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setDemandeurs(data.data || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetch(`${API}/gestionProduits/produits`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => { if (d.success) setProduits(d.data || []); })
      .catch(() => setMessage({ type: 'error', text: 'Erreur de chargement des produits' }))
      .finally(() => setLoadingProduits(false));

    fetchDemandes(1);
    if (isAdmin) fetchDemandeurs();
  }, []);

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const applyFilters = () => {
    fetchDemandes(1);
  };

  const resetFilters = () => {
    setFilters({ statut: '', date_from: '', date_to: '', search: '', demandeur_id: '' });
    fetchDemandes(1);
  };

  const addItem = () => {
    setItems((prev) => [...prev, emptyItem()]);
  };

  const removeItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, value) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.produit_id !== '');
    if (validItems.length === 0) {
      setMessage({ type: 'error', text: 'Veuillez sélectionner au moins un produit' });
      return;
    }
    for (const it of validItems) {
      if (it.quantite < 1) {
        setMessage({ type: 'error', text: 'La quantité doit être au moins 1' });
        return;
      }
    }
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(`${API}/demandes`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          items: validItems.map((it) => ({
            produit_id: parseInt(it.produit_id),
            quantite: parseInt(it.quantite),
          })),
          justification,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: `${data.count || validItems.length} demande(s) créée(s) avec succès` });
        setItems([emptyItem()]);
        setJustification('');
        fetchDemandes(1);
      } else {
        setMessage({ type: 'error', text: data.message || 'Erreur lors de la création' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Erreur réseau' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`${API}/demandes/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Demande supprimée' });
        fetchDemandes(pagination.page);
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.message || 'Erreur de suppression' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Erreur réseau' });
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;
    fetchDemandes(newPage);
  };

  const statusBadge = (statut) => {
    const map = {
      EN_ATTENTE: { label: 'En attente', cls: 'badge-pending' },
      ACCEPTEE: { label: 'Acceptée', cls: 'badge-approved' },
      REJETEE: { label: 'Rejetée', cls: 'badge-rejected' },
    };
    const s = map[statut] || { label: statut, cls: 'badge-pending' };
    return <span className={`status-badge ${s.cls}`}>{s.label}</span>;
  };

  const renderFilters = () => (
    <div className="demande-filters-bar">
      <div className="demande-filters-row">
        <select
          className="demande-filter-select"
          value={filters.statut}
          onChange={(e) => handleFilterChange('statut', e.target.value)}
        >
          <option value="">Tous les statuts</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="ACCEPTEE">Acceptée</option>
          <option value="REJETEE">Rejetée</option>
        </select>
        <input
          type="date"
          className="demande-filter-date"
          value={filters.date_from}
          onChange={(e) => handleFilterChange('date_from', e.target.value)}
          placeholder="Date début"
        />
        <input
          type="date"
          className="demande-filter-date"
          value={filters.date_to}
          onChange={(e) => handleFilterChange('date_to', e.target.value)}
          placeholder="Date fin"
        />
        {isAdmin && (
          <select
            className="demande-filter-select"
            value={filters.demandeur_id}
            onChange={(e) => handleFilterChange('demandeur_id', e.target.value)}
          >
            <option value="">Tous les demandeurs</option>
            {demandeurs.map((u) => (
              <option key={u.id} value={u.id}>{u.prenom} {u.nom}</option>
            ))}
          </select>
        )}
        <input
          type="text"
          className="demande-filter-input"
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
          placeholder="Rechercher..."
          onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
        />
        <button className="demande-filter-btn" onClick={applyFilters}>Filtrer</button>
        <button className="demande-filter-btn demande-filter-reset" onClick={resetFilters}>Réinitialiser</button>
      </div>
    </div>
  );

  const renderPagination = () => {
    if (pagination.totalPages <= 1) return null;
    return (
      <div className="demande-pagination">
        <button
          className="demande-page-btn"
          disabled={pagination.page <= 1}
          onClick={() => handlePageChange(pagination.page - 1)}
        >
          &laquo; Précédent
        </button>
        <span className="demande-page-info">
          Page {pagination.page} / {pagination.totalPages} ({pagination.total} résultat(s))
        </span>
        <button
          className="demande-page-btn"
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => handlePageChange(pagination.page + 1)}
        >
          Suivant &raquo;
        </button>
      </div>
    );
  };

  return (
    <div className="demande-produit-container">
      <div className="demande-produit-header">
        <h2 className="demande-produit-title">
          {isAdmin ? 'Gestion des Demandes' : 'Demande de Produit'}
        </h2>
        <p className="demande-produit-subtitle">
          {isAdmin
            ? 'Consulter et gérer toutes les demandes d\'approvisionnement'
            : 'Soumettre une nouvelle demande d\'approvisionnement'}
        </p>
      </div>

      {message && (
        <div className={`demande-message ${message.type}`}>
          {message.text}
          <button className="demande-message-close" onClick={() => setMessage(null)}>&times;</button>
        </div>
      )}

      {renderFilters()}

      <div className="demande-produit-grid">
        {/* ── Formulaire (responsable only) ── */}
        {!isAdmin && (
          <div className="demande-card demande-form-card">
            <h3 className="demande-card-title">Nouvelle Demande</h3>
            <form onSubmit={handleSubmit}>
              <div className="demande-items-table">
                <div className="demande-items-header">
                  <span className="dh-produit">Produit</span>
                  <span className="dh-qte">Qté</span>
                  <span className="dh-action" />
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="demande-item-row">
                    <select
                      className="demande-select"
                      value={item.produit_id}
                      onChange={(e) => updateItem(idx, 'produit_id', e.target.value)}
                      disabled={loadingProduits}
                    >
                      <option value="">
                        {loadingProduits ? 'Chargement...' : '-- Produit --'}
                      </option>
                      {produits.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom} (Stock: {p.quantite || 0})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="demande-input demande-qty-input"
                      value={item.quantite}
                      onChange={(e) => updateItem(idx, 'quantite', Math.max(1, parseInt(e.target.value) || 1))}
                      min="1"
                    />
                    <button
                      type="button"
                      className="demande-remove-item-btn"
                      onClick={() => removeItem(idx)}
                      disabled={items.length <= 1}
                      title="Supprimer ce produit"
                    >
                      &times;
                    </button>
                  </div>
                ))}
                <button type="button" className="demande-add-item-btn" onClick={addItem}>
                  + Ajouter un produit
                </button>
              </div>
              <div className="demande-form-group">
                <label className="demande-label">Justification</label>
                <textarea
                  className="demande-textarea"
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  rows={3}
                  placeholder="Raison de la demande..."
                />
              </div>
              <button type="submit" className="demande-submit-btn" disabled={submitting}>
                {submitting ? 'Envoi en cours...' : 'Soumettre la demande'}
              </button>
            </form>
            <div className="demande-info-hint">
              Tous les produits ci-dessus seront inclus dans une seule demande groupée.
            </div>
          </div>
        )}

        {/* ── Liste des demandes ── */}
        <div className="demande-card demande-list-card">
          <h3 className="demande-card-title">
            {isAdmin ? 'Toutes les Demandes' : 'Mes Demandes'}
          </h3>
          {loadingDemandes ? (
            <div className="demande-loader">
              <div className="demande-spinner" />
              <p>Chargement des demandes...</p>
            </div>
          ) : demandes.length === 0 ? (
            <p className="demande-empty">Aucune demande trouvée</p>
          ) : (
            <>
              <div className="demande-table-wrap">
                <table className="demande-table">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Qté</th>
                      <th>Justification</th>
                      <th>Statut</th>
                      <th>Motif</th>
                      {isAdmin && <th>Demandeur</th>}
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {demandes.map((d) => (
                      <tr key={d.id}>
                        <td>{d.produit_nom || d.product_name || `#${d.produit_id}`}</td>
                        <td>{d.quantite}</td>
                        <td className="demande-justif-cell">{d.justification || '—'}</td>
                        <td>{statusBadge(d.statut)}</td>
                        <td className="demande-motif-cell">{d.commentaire_admin || '—'}</td>
                        {isAdmin && (
                          <td className="demande-demandeur-cell">
                            {d.demandeur_prenom} {d.demandeur_nom}
                          </td>
                        )}
                        <td>{new Date(d.created_at).toLocaleDateString('fr-FR')}</td>
                        <td>
                          {d.statut === 'EN_ATTENTE' && (
                            <button
                              className="demande-delete-btn"
                              onClick={() => handleDelete(d.id)}
                              title="Supprimer"
                            >
                              &times;
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {renderPagination()}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DemandeProduit;
