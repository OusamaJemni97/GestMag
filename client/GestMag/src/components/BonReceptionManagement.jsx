import { useState, useEffect, useCallback } from 'react';
import '../styles/BonReceptionManagement.css';
import { getSocket } from '../services/socketClient.js';
import { API_BASE } from '../services/config.js';

const API = API_BASE;

const BonReceptionManagement = () => {
  const [activeTab, setActiveTab] = useState('list'); // 'list' or 'create'
  const [brs, setBrs] = useState([]);
  const [produits, setProduits] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedBr, setSelectedBr] = useState(null); // For details modal
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    date_reception: new Date().toISOString().split('T')[0],
    fournisseur_id: '',
    items: [{ produit_id: '', quantite: 1 }]
  });

  const fetchBrs = useCallback(async () => {
    try {
      const res = await fetch(`${API}/br`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` }
      });
      const data = await res.json();
      if (data.success) setBrs(data.data);
    } catch (err) {
      console.error('Error fetching BRs:', err);
    }
  }, []);

  const fetchMeta = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    try {
      const [pRes, fRes] = await Promise.all([
        fetch(`${API}/gestionProduits/produits`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/fournisseurs`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      const pData = await pRes.json();
      const fData = await fRes.json();
      if (pData.success) setProduits(pData.data);
      if (fData.success) setFournisseurs(fData.data);
    } catch (err) {
      console.error('Error fetching meta:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBrs();
    fetchMeta();
  }, [fetchBrs, fetchMeta]);

  /* ── real-time updates via Socket.IO ── */
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onUpdate = () => { fetchBrs(); fetchMeta(); };
    socket.on('stock_updated', onUpdate);
    socket.on('movement_created', onUpdate);
    return () => {
      socket.off('stock_updated', onUpdate);
      socket.off('movement_created', onUpdate);
    };
  }, [fetchBrs, fetchMeta]);

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { produit_id: '', quantite: 1 }]
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.items.length === 0) return alert('Veuillez ajouter au moins un produit');
    
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/br`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (data.success) {
        alert('✅ Bon de réception enregistré !');
        setFormData({
          date_reception: new Date().toISOString().split('T')[0],
          fournisseur_id: '',
          items: [{ produit_id: '', quantite: 1 }]
        });
        fetchBrs();
        setActiveTab('list');
      } else {
        const msg = data.error ? `${data.message} (${data.error})` : data.message;
        alert('❌ ' + msg);
      }
    } catch (err) {
      console.error('❌ Erreur lors de l\'enregistrement du BR:', err);
      if (err instanceof TypeError) {
        alert('Erreur réseau : vérifiez que le serveur est accessible');
      } else {
        alert('Erreur lors du traitement de la réponse du serveur');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (id) => {
    try {
      const res = await fetch(`${API}/br/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedBr(data.data);
        setShowModal(true);
      }
    } catch (err) {
      alert('Erreur lors de la récupération des détails');
    }
  };


  if (loading) return <div className="dash-loader"><div className="dash-spinner" /></div>;

  return (
    <div className="br-container">
      <div className="br-header">
        <div>
          <h2 className="br-title">Bons de Réception</h2>
          <p className="pm-subtitle">Gestion manuelle des entrées de stock</p>
        </div>
        <div className="br-tabs">
          <button 
            className={`br-tab-btn ${activeTab === 'list' ? 'active' : ''}`}
            onClick={() => setActiveTab('list')}
          >
            📋 Liste des BR
          </button>
          <button 
            className={`br-tab-btn ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            ➕ Nouveau BR
          </button>
        </div>
      </div>

      {activeTab === 'list' ? (
        <div className="br-list-wrapper">
          <table className="br-list-table">
            <thead>
              <tr>
                <th>N° Bon</th>
                <th>Date</th>
                <th>Fournisseur</th>
                <th>Utilisateur</th>
                <th>État</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {brs.map(br => (
                <tr key={br.id}>
                  <td><strong>{br.num_br}</strong></td>
                  <td>{new Date(br.date_reception).toLocaleDateString()}</td>
                  <td>{br.fournisseur_nom || '—'}</td>
                  <td>{br.utilisateur_nom}</td>
                  <td><span className={`br-badge ${br.status}`}>{br.status}</span></td>
                  <td>
                    <button className="pm-btn-edit" onClick={() => handleViewDetails(br.id)} title="Voir détails">👁</button>
                  </td>
                </tr>
              ))}
              {brs.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    Aucun bon de réception trouvé
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="br-form-card">
          <form onSubmit={handleSubmit}>
            <div className="br-form-grid">
              <div className="br-form-group">
                <label>Date de Réception</label>
                <input 
                  type="date" 
                  value={formData.date_reception}
                  onChange={e => setFormData({ ...formData, date_reception: e.target.value })}
                  required
                />
              </div>
              <div className="br-form-group">
                <label>Fournisseur</label>
                <select 
                  value={formData.fournisseur_id}
                  onChange={e => setFormData({ ...formData, fournisseur_id: e.target.value })}
                >
                  <option value="">-- Sélectionner --</option>
                  {fournisseurs.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
                </select>
              </div>
            </div>

            <div className="br-items-section">
              <div className="br-items-header">
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Produits reçus</h3>
                <button type="button" className="br-btn-add-row" onClick={handleAddItem}>
                  + Ajouter une ligne
                </button>
              </div>
              
              <table className="br-items-table">
                <thead>
                  <tr>
                    <th style={{ width: '50%' }}>Produit</th>
                    <th style={{ width: '40%' }}>Quantité</th>
                    <th style={{ width: '10%' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {formData.items.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <select 
                          style={{ width: '100%' }}
                          value={item.produit_id}
                          onChange={e => handleItemChange(idx, 'produit_id', e.target.value)}
                          required
                        >
                          <option value="">-- Choisir un produit --</option>
                          {produits.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
                        </select>
                      </td>
                      <td>
                        <input 
                          type="number" 
                          min="1" 
                          style={{ width: '100%' }}
                          value={item.quantite}
                          onChange={e => handleItemChange(idx, 'quantite', e.target.value)}
                          required
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {formData.items.length > 1 && (
                          <button type="button" className="br-btn-remove" onClick={() => handleRemoveItem(idx)}>
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="br-footer">
              <button type="submit" className="br-btn-submit" disabled={submitting}>
                {submitting ? 'Enregistrement...' : 'Valider le Bon de Réception'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ══ DETAILS MODAL ══ */}
      {showModal && selectedBr && (
        <div className="br-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="br-modal" onClick={e => e.stopPropagation()}>
            <div className="br-modal-header">
              <h3>Détails du Bon de Réception</h3>
              <button className="br-close-btn" onClick={() => setShowModal(false)}>×</button>
            </div>
            
            <div className="br-modal-body">
              <div className="br-print-header">
                <h2>Bon de Réception</h2>
              </div>
              <div className="br-details-grid">
                <div><strong>N° Bon:</strong> {selectedBr.num_br}</div>
                <div><strong>Date:</strong> {new Date(selectedBr.date_reception).toLocaleDateString()}</div>
                <div><strong>Fournisseur:</strong> {selectedBr.fournisseur_nom || '—'}</div>
                <div><strong>Utilisateur:</strong> {selectedBr.utilisateur_nom}</div>
              </div>

              <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>Articles Reçus</h4>
              <table className="br-items-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th className="col-center">Quantité</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBr.details.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.produit_nom}</td>
                      <td className="col-center">{item.quantite}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="br-modal-footer">
              <button className="br-btn-cancel" onClick={() => setShowModal(false)}>Fermer</button>
              <button className="br-btn-submit" onClick={() => window.print()}>Imprimer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BonReceptionManagement;
