import { useState, useEffect, useCallback } from 'react';
import '../styles/CategoriesManagement.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE + '/categories';

/* ── helpers ── */
const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const isAuthorized = (roles) => roles.includes('administrateur') || roles.includes('gestionnaire_magasin');

const CategoriesManagement = () => {
  const [userRoles, setUserRoles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [produits,   setProduits]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);
  const [submitting, setSubmitting] = useState(false);

  /* ── selected category view ── */
  const [selectedCat, setSelectedCat] = useState(null); // id de la catégorie sélectionnée

  /* ── modal ── */
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [nom, setNom] = useState('');
  const [formError, setFormError] = useState('');

  /* ── fetch data ── */
  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    try {
      const [cRes, pRes] = await Promise.all([
        fetch(API, { headers: authHeaders() }),
        fetch(`${API_BASE}/gestionProduits/produits`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      const cData = await cRes.json();
      const pData = await pRes.json();
      
      if (cRes.ok) setCategories(cData.data || []);
      if (pRes.ok) setProduits(pData.data || []);
      
      if (!cRes.ok) setError(cData.message || 'Erreur chargement catégories');
    } catch {
      setError('Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // جلب دور المستخدم للتأكد من الصلاحيات
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    fetch(`${API_BASE}/auth/me`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user?.roles) setUserRoles(d.user.roles);
      })
      .catch((err) => { console.error('Erreur chargement catégories:', err); });

    fetchData();
  }, [fetchData]);

  /* ── actions ── */
  const openModal = (cat = null) => {
    setFormError('');
    if (cat) {
      setEditingCat(cat);
      setNom(cat.nom);
    } else {
      setEditingCat(null);
      setNom('');
    }
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nom.trim()) {
      setFormError('Le nom est obligatoire');
      return;
    }

    setSubmitting(true);
    setFormError('');
    const url = editingCat ? `${API}/${editingCat.id}` : `${API}/`;
    const method = editingCat ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify({ nom: nom.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchData();
        closeModal();
      } else {
        setFormError(data.message || "Erreur lors de l'enregistrement");
      }
    } catch {
      setFormError('Erreur réseau');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Supprimer la catégorie "${cat.nom}" ?`)) return;

    try {
      const res = await fetch(`${API}/${cat.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchData();
      } else {
        alert(data.message || 'Erreur lors de la suppression');
      }
    } catch {
      alert('Erreur réseau');
    }
  };

  if (loading) return (
    <div className="cat-loader">
      <div className="cat-spinner" />
      <span>Chargement des catégories…</span>
    </div>
  );

  return (
    <div className="cat-container">
      <div className="cat-header">
        <div>
          <h2 className="cat-title">Gestion des Catégories</h2>
          <p className="cat-subtitle">Organisez vos produits par types</p>
        </div>
        {isAuthorized(userRoles) && (
          <button className="cat-btn-add" onClick={() => openModal()}>
            + Nouvelle Catégorie
          </button>
        )}
      </div>

      {error && <div className="cat-error-msg">⚠ {error}</div>}

      <div className="cat-main-layout">
        <div className="cat-list-side">
          <div className="cat-table-wrapper">
            <table className="cat-table">
              <thead>
                <tr>
                  <th>Nom de la catégorie</th>
                  {isAuthorized(userRoles) && <th className="col-center">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => {
                  const isSelected = selectedCat?.id === cat.id;
                  return (
                    <tr key={cat.id} className={isSelected ? 'row-selected' : ''} onClick={() => setSelectedCat(cat)}>
                      <td className="cat-nom-cell">
                        <div className="cat-name-flex">
                          <span>{cat.nom}</span>
                          <span className="cat-count-pill">
                            {produits.filter(p => p.categorie_id === cat.id).length} produits
                          </span>
                        </div>
                      </td>
                      {isAuthorized(userRoles) && (
                        <td className="col-center" onClick={e => e.stopPropagation()}>
                          <div className="cat-actions">
                            <button className="cat-btn-edit" onClick={() => openModal(cat)} title="Modifier">✎</button>
                            <button className="cat-btn-delete" onClick={() => handleDelete(cat)} title="Supprimer">🗑</button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {categories.length === 0 && (
                  <tr>
                    <td colSpan={isAuthorized(userRoles) ? 2 : 1} className="cat-empty">
                      Aucune catégorie trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ══ PRODUCT LIST SIDE ══ */}
        <div className="cat-products-side">
          {selectedCat ? (
            <div className="prod-list-card">
              <div className="prod-list-header">
                <h3>Produits : {selectedCat.nom}</h3>
                <button className="close-side" onClick={() => setSelectedCat(null)}>×</button>
              </div>
              <div className="prod-scroll">
                {produits.filter(p => p.categorie_id === selectedCat.id).length > 0 ? (
                  <table className="mini-prod-table">
                    <thead>
                      <tr>
                        <th>Nom</th>
                        <th className="col-center">Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {produits
                        .filter(p => p.categorie_id === selectedCat.id)
                        .map(p => (
                          <tr key={p.id}>
                            <td>{p.nom}</td>
                            <td className="col-center">
                              <span className={`mini-stock ${p.quantite <= p.seuil_min ? 'warn' : ''}`}>
                                {p.quantite}
                              </span>
                            </td>
                          </tr>
                        ))
                      }
                    </tbody>
                  </table>
                ) : (
                  <div className="cat-empty-state">
                    <p>Aucun produit dans cette catégorie</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="cat-selection-prompt">
              <span className="prompt-icon">👈</span>
              <p>Sélectionnez une catégorie pour voir ses produits</p>
            </div>
          )}
        </div>
      </div>

      {/* ══ MODAL ══ */}
      {isModalOpen && (
        <div className="cat-modal-overlay" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="cat-modal">
            <div className="cat-modal-header">
              <h3>{editingCat ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h3>
              <button className="cat-modal-close" onClick={closeModal}>×</button>
            </div>
            <form onSubmit={handleSubmit} className="cat-form">
              {formError && <div className="cat-form-error">⚠ {formError}</div>}
              <div className="cat-form-group">
                <label>Nom de la catégorie</label>
                <input
                  type="text"
                  value={nom}
                  onChange={e => setNom(e.target.value)}
                  placeholder="Ex: Électronique, Mobilier..."
                  autoFocus
                />
              </div>
              <div className="cat-modal-actions">
                <button type="button" className="cat-btn-cancel" onClick={closeModal}>Annuler</button>
                <button type="submit" className="cat-btn-submit" disabled={submitting}>
                  {submitting ? 'Enregistrement...' : (editingCat ? 'Mettre à jour' : 'Créer')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoriesManagement;
