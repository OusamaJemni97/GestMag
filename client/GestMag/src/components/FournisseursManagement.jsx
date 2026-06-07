import { useState, useEffect, useCallback } from 'react';
import '../styles/FournisseursManagement.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE + '/fournisseurs';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const FournisseursManagement = () => {
  const [userRoles, setUserRoles] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  /* Modal state */
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFour, setEditingFour] = useState(null);
  const [formData, setFormData] = useState({ nom: '', email: '', telephone: '', adresse: '' });
  const [formError, setFormError] = useState('');

  const isManager = userRoles.includes('gestionnaire_magasin');

  const fetchFournisseurs = useCallback(async () => {
    try {
      const res = await fetch(API, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setFournisseurs(data.data || []);
      else setError(data.message || 'Erreur chargement');
    } catch {
      setError('Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;

    // Fetch user profile for roles
    fetch(`${API_BASE}/auth/me`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user?.roles) setUserRoles(d.user.roles);
      })
      .catch((err) => { console.error('Erreur chargement rôles:', err); });

    fetchFournisseurs();
  }, [fetchFournisseurs]);

  const openModal = (four = null) => {
    setFormError('');
    if (four) {
      setEditingFour(four);
      setFormData({ nom: four.nom, email: four.email || '', telephone: four.telephone || '', adresse: four.adresse || '' });
    } else {
      setEditingFour(null);
      setFormData({ nom: '', email: '', telephone: '', adresse: '' });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nom.trim()) {
      setFormError('Le nom est obligatoire');
      return;
    }

    setSubmitting(true);
    setFormError('');
    const url = editingFour ? `${API}/${editingFour.id}` : `${API}/`;
    const method = editingFour ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchFournisseurs();
        closeModal();
      } else {
        setFormError(data.message || "Erreur d'enregistrement");
      }
    } catch {
      setFormError('Erreur réseau');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (four) => {
    if (!window.confirm(`Supprimer le fournisseur "${four.nom}" ?`)) return;

    try {
      const res = await fetch(`${API}/${four.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchFournisseurs();
      } else {
        alert(data.message || 'Erreur suppression');
      }
    } catch {
      alert('Erreur réseau');
    }
  };

  if (loading) return (
    <div className="four-loader">
      <div className="four-spinner" />
      <span>Chargement des fournisseurs...</span>
    </div>
  );

  return (
    <div className="four-container">
      <div className="four-header">
        <div>
          <h2 className="four-title">Gestion des Fournisseurs</h2>
          <p className="four-subtitle">Gérez vos partenaires et approvisionnements</p>
        </div>
        {isManager && (
          <button className="four-btn-add" onClick={() => openModal()}>
            + Nouveau Fournisseur
          </button>
        )}
      </div>

      {error && <div className="four-error-msg">⚠ {error}</div>}

      <div className="four-table-wrapper">
        <table className="four-table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Contact</th>
              <th>Adresse</th>
              {isManager && <th className="col-center">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {fournisseurs.map(f => (
              <tr key={f.id}>
                <td className="four-nom-cell">{f.nom}</td>
                <td>
                    <div className="four-contact-info">
                        {f.email && <span>📧 {f.email}</span>}
                        {f.telephone && <span>📞 {f.telephone}</span>}
                    </div>
                </td>
                <td className="four-addr-cell">{f.adresse || '—'}</td>
                {isManager && (
                  <td className="col-center">
                    <div className="four-actions">
                      <button className="four-btn-edit" onClick={() => openModal(f)} title="Modifier">✎</button>
                      <button className="four-btn-delete" onClick={() => handleDelete(f)} title="Supprimer">🗑</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {fournisseurs.length === 0 && (
              <tr>
                <td colSpan={isManager ? 4 : 3} className="four-empty">
                  Aucun fournisseur trouvé.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="four-modal-overlay" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="four-modal">
            <div className="four-modal-header">
              <h3>{editingFour ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</h3>
              <button className="four-modal-close" onClick={closeModal}>×</button>
            </div>
            <form onSubmit={handleSubmit} className="four-form">
              {formError && <div className="four-form-error">⚠ {formError}</div>}
              
              <div className="four-form-group">
                <label>Nom complet</label>
                <input
                  type="text"
                  value={formData.nom}
                  onChange={e => setFormData({ ...formData, nom: e.target.value })}
                  placeholder="Ex: SARL Electronics..."
                  required
                />
              </div>

              <div className="four-form-row">
                <div className="four-form-group">
                    <label>E-mail</label>
                    <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="contact@email.com"
                    />
                </div>
                <div className="four-form-group">
                    <label>Téléphone</label>
                    <input
                    type="text"
                    value={formData.telephone}
                    onChange={e => setFormData({ ...formData, telephone: e.target.value })}
                    placeholder="00 000 000"
                    />
                </div>
              </div>

              <div className="four-form-group">
                <label>Adresse</label>
                <textarea
                  value={formData.adresse}
                  onChange={e => setFormData({ ...formData, adresse: e.target.value })}
                  placeholder="Adresse complète..."
                  rows="2"
                />
              </div>

              <div className="four-modal-actions">
                <button type="button" className="four-btn-cancel" onClick={closeModal}>Annuler</button>
                <button type="submit" className="four-btn-submit" disabled={submitting}>
                  {submitting ? 'Enregistrement...' : (editingFour ? 'Mettre à jour' : 'Créer')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FournisseursManagement;
