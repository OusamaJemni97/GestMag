import { useState, useEffect } from 'react';
import '../styles/DemandeProduit.css';

const API = 'http://localhost:5000/api';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const emptyItem = () => ({ produit_id: '', quantite: 1 });

const DemandeProduit = () => {
  const [produits, setProduits] = useState([]);
  const [demandes, setDemandes] = useState([]);
  const [loadingProduits, setLoadingProduits] = useState(true);
  const [loadingDemandes, setLoadingDemandes] = useState(true);

  const [items, setItems] = useState([emptyItem()]);
  const [justification, setJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const fetchProduits = async () => {
    try {
      const res = await fetch(`${API}/gestionProduits/produits`, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setProduits(data.data || []);
    } catch {
      setMessage({ type: 'error', text: 'Erreur de chargement des produits' });
    } finally {
      setLoadingProduits(false);
    }
  };

  const fetchDemandes = async () => {
    try {
      const res = await fetch(`${API}/demandes/mes`, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setDemandes(data.data || []);
    } catch {
      setMessage({ type: 'error', text: 'Erreur de chargement des demandes' });
    } finally {
      setLoadingDemandes(false);
    }
  };

  useEffect(() => {
    fetchProduits();
    fetchDemandes();
  }, []);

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
        fetchDemandes();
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
        fetchDemandes();
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.message || 'Erreur de suppression' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Erreur réseau' });
    }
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

  return (
    <div className="demande-produit-container">
      <div className="demande-produit-header">
        <h2 className="demande-produit-title">Demande de Produit</h2>
        <p className="demande-produit-subtitle">Soumettre une nouvelle demande d'approvisionnement</p>
      </div>

      {message && (
        <div className={`demande-message ${message.type}`}>
          {message.text}
          <button className="demande-message-close" onClick={() => setMessage(null)}>&times;</button>
        </div>
      )}

      <div className="demande-produit-grid">
        {/* ── Formulaire ── */}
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

        {/* ── Liste des demandes ── */}
        <div className="demande-card demande-list-card">
          <h3 className="demande-card-title">Mes Demandes</h3>
          {loadingDemandes ? (
            <div className="demande-loader">
              <div className="demande-spinner" />
              <p>Chargement des demandes...</p>
            </div>
          ) : demandes.length === 0 ? (
            <p className="demande-empty">Aucune demande pour le moment</p>
          ) : (
            <div className="demande-table-wrap">
              <table className="demande-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Qté</th>
                    <th>Justification</th>
                    <th>Statut</th>
                    <th>Motif</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {demandes.map((d) => (
                    <tr key={d.id}>
                      <td>{d.produit_nom || `#${d.produit_id}`}</td>
                      <td>{d.quantite}</td>
                      <td className="demande-justif-cell">{d.justification || '—'}</td>
                      <td>{statusBadge(d.statut)}</td>
                      <td className="demande-motif-cell">{d.commentaire_admin || '—'}</td>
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
          )}
        </div>
      </div>
    </div>
  );
};

export default DemandeProduit;
