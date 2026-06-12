import { useState, useEffect, useCallback, useRef } from 'react';
import '../styles/ProduitsManagement.css';
import MovementsView from './Movements/MovementsView.jsx';
import { getSocket } from '../services/socketClient.js';
import { API_BASE } from '../services/config.js';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
 
const API            = API_BASE + '/gestionProduits';
const API_CATEGORIES = `${API}/categories`;
const API_FOURN      = `${API}/fournisseurs`;
const API_RAPPORT    = API_BASE + '/rapports';
 
/* ── helpers ── */
const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});
 
/* Récupère le rôle depuis le localStorage (stocké lors du login) */
const getUserRoles = () => {
  try {
    const raw = localStorage.getItem('userRoles'); // ex: '["administrateur"]'
    if (raw) return JSON.parse(raw);
    // Fallback : décoder le JWT si userRoles non stocké séparément
    const token = localStorage.getItem('accessToken');
    if (!token) return [];
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.roles || [];
  } catch {
    return [];
  }
};
 
const isAdmin = (roles) => roles.includes('administrateur');
const isGestionnaire = (roles) => roles.includes('gestionnaire_magasin');
 
const EMPTY_FORM = {
  nom: '', categorie_id: '', seuil_min: '',
};
 
/* ══════════════════════════════════════════════
   ProduitsManagement
══════════════════════════════════════════════ */
const ProduitsManagement = () => {
  /* ── rôle de l'utilisateur connecté ── */
  const [userRoles, setUserRoles] = useState([]);
  const readOnly = !isGestionnaire(userRoles); // admin = lecture seule
 
  /* ── data ── */
  const [produits,     setProduits]     = useState([]);
  const [categories,   setCategories]   = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [history,      setHistory]      = useState([]);
  const [movements,    setMovements]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  /* ── tabs logic ── */
  const [activeTab, setActiveTab] = useState('list'); // 'list', 'form', 'history', 'movements', 'rapport'
  
  /* ── modal (gestionnaire uniquement) ── */
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [formData,    setFormData]    = useState(EMPTY_FORM);
  const [formError,   setFormError]   = useState('');
  const [message,     setMessage]     = useState(null);
  const [submitting,  setSubmitting]  = useState(false);
 
  /* ── detail panel ── */
  const [detailProd, setDetailProd] = useState(null);
 
  /* ── filters ── */
  const [search,       setSearch]       = useState('');
  const [filterCat,    setFilterCat]    = useState('');
  const [filterStock,  setFilterStock]  = useState('all');

  /* ── rapport / top produits ── */
  const [rapportData, setRapportData] = useState([]);
  const [rapportResume, setRapportResume] = useState(null);
  const [rapportLoading, setRapportLoading] = useState(false);
  const [rapportFilters, setRapportFilters] = useState({
    date_from: '', date_to: '', statut: '', categorie_id: '', limit: 10,
  });
 
  /* ─────────────── init rôle ─────────────── */
  useEffect(() => {
    // Priorité : récupérer le rôle depuis /api/auth/me pour être sûr
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    fetch(`${API_BASE}/auth/me`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user?.roles) {
          setUserRoles(d.user.roles);
          // Si gestionnaire, ouvrir par défaut le formulaire
          if (isGestionnaire(d.user.roles)) setActiveTab('form');
        }
      })
      .catch((err) => { console.error('Erreur chargement auth/me:', err);
        const roles = getUserRoles();
        setUserRoles(roles);
        if (isGestionnaire(roles)) setActiveTab('form');
      });
  }, []);
 
  /* ─────────────── fetch ─────────────── */
  const fetchProduits = useCallback(async () => {
    try {
      const res  = await fetch(`${API}/produits`, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setProduits(data.data || []);
      else        setError(data.message || 'Erreur chargement produits');
    } catch {
      setError('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  }, []);
 
  const fetchMeta = useCallback(async () => {
    try {
      const [cRes, fRes] = await Promise.all([
        fetch(API_CATEGORIES, { headers: authHeaders() }),
        fetch(API_FOURN,      { headers: authHeaders() }),
      ]);
      if (cRes.ok) { const d = await cRes.json(); setCategories(d.data   || []); }
      if (fRes.ok) { const d = await fRes.json(); setFournisseurs(d.data || []); }
    } catch { console.error('Erreur chargement meta (catégories/fournisseurs)'); }
  }, []);

  const fetchHistory = useCallback(async () => {
    if (!isAdmin(userRoles)) return;
    try {
      const res = await fetch(`${API}/history`, { headers: authHeaders() });
      const d = await res.json();
      if (res.ok) setHistory(d.data || []);
    } catch (e) { console.error('Erreur chargement historique:', e); }
  }, [userRoles]);

  const fetchMovements = useCallback(async () => {
    try {
      const res = await fetch(`${API}/movements`, { headers: authHeaders() });
      const d = await res.json();
      if (res.ok) setMovements(d.data || []);
    } catch (e) { console.error('Erreur chargement mouvements:', e); }
  }, []);

  const fetchRapport = useCallback(async () => {
    setRapportLoading(true);
    try {
      const params = new URLSearchParams();
      if (rapportFilters.date_from) params.set('date_from', rapportFilters.date_from);
      if (rapportFilters.date_to) params.set('date_to', rapportFilters.date_to);
      if (rapportFilters.statut) params.set('statut', rapportFilters.statut);
      if (rapportFilters.categorie_id) params.set('categorie_id', rapportFilters.categorie_id);
      params.set('limit', rapportFilters.limit);
      const res = await fetch(`${API_RAPPORT}/top-produits?${params}`, { headers: authHeaders() });
      const d = await res.json();
      if (res.ok) {
        setRapportData(d.data || []);
        setRapportResume(d.resume || null);
      }
    } catch (e) { console.error('Erreur chargement rapport:', e); }
    finally { setRapportLoading(false); }
  }, [rapportFilters]);

  useEffect(() => { 
    fetchProduits(); 
    fetchMeta(); 
    if (activeTab === 'movements' || activeTab === 'list' ) fetchMovements();
  }, [fetchProduits, fetchMeta, fetchHistory, fetchMovements, activeTab]);

  useEffect(() => {
    if (activeTab === 'rapport') fetchRapport();
  }, [activeTab, fetchRapport]);

  /* ── real-time updates via Socket.IO ── */
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onStockUpdated = () => { fetchProduits(); };
    const onMovementCreated = () => { fetchMovements(); };

    socket.on('stock_updated', onStockUpdated);
    socket.on('movement_created', onMovementCreated);

    return () => {
      socket.off('stock_updated', onStockUpdated);
      socket.off('movement_created', onMovementCreated);
    };
  }, [fetchProduits, fetchMovements]);
 
  /* ─────────────── modal (gestionnaire only) ─────────────── */
  const openModal = (prod = null) => {
    if (readOnly) return;
    setFormError('');
    setDetailProd(null);
    if (prod) {
      setEditingProd(prod);
      setFormData({
        nom:            prod.nom            || '',
        categorie_id:   prod.categorie_id   ?? '',
        seuil_min:      prod.seuil_min      ?? '',
      });
    } else {
      setEditingProd(null);
      setFormData(EMPTY_FORM);
    }
    setIsModalOpen(true);
  };
 
  const closeModal = () => { setIsModalOpen(false); setEditingProd(null); };
 
  /* ─────────────── submit ─────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    setFormError('');

    if (!formData.nom.trim()) {
      setFormError('Le nom est obligatoire.');
      return;
    }

    // التحقق من عدم وجود منتج بنفس الاسم محلياً
    const duplicate = produits.find(p =>
      p.nom.trim().toLowerCase() === formData.nom.trim().toLowerCase() &&
      (!editingProd || p.id !== editingProd.id)
    );
    if (duplicate) {
      setFormError('Un produit avec ce nom existe déjà.');
      return;
    }

    setSubmitting(true);
    const isEdit   = !!editingProd;
    const url    = isEdit ? `${API}/up/${editingProd.id}` : `${API}/`;
    const method = isEdit ? 'PUT' : 'POST';

    const payload = {
      ...formData,
      categorie_id:   formData.categorie_id   || null,
      seuil_min:      formData.seuil_min !== '' ? Number(formData.seuil_min) : 0,
    };

    try {
      const res  = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (res.ok) {
        await fetchProduits();
        setFormData(EMPTY_FORM);
        closeModal();
        setMessage({ type: 'success', text: isEdit ? '✅ Produit modifié avec succès' : '✅ Produit ajouté avec succès' });
      } else {
        setFormError(data.message || "Erreur lors de l'enregistrement.");
      }
    } catch {
      setFormError('Erreur réseau.');
    } finally {
      setSubmitting(false);
    }
  };

  /* auto-dismiss message after 4s */
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);
 
  /* ─────────────── delete (gestionnaire only) ─────────────── */
  const handleDelete = async (prod) => {
    if (readOnly) return;
    if (!window.confirm(`Supprimer "${prod.nom}" ?`)) return;
    try {
      const res  = await fetch(`${API}/delete/${prod.id}`, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json();
      if (res.ok) { await fetchProduits(); if (detailProd?.id === prod.id) setDetailProd(null); }
      else        alert(data.message || 'Erreur suppression.');
    } catch {
      alert('Erreur réseau.');
    }
  };
 
  /* ─────────────── filtered list ─────────────── */
  const filtered = produits.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = !search ||
      p.nom.toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q) ||
      (p.categorie   || '').toLowerCase().includes(q) ||
      (p.fournisseur || '').toLowerCase().includes(q);
    const matchCat   = !filterCat || String(p.categorie_id) === filterCat;
    const matchStock =
      filterStock === 'all' ? true :
      filterStock === 'ok'  ? p.quantite > (3 * p.seuil_min) :
      filterStock === 'low' ? p.quantite >= p.seuil_min && p.quantite <= (3 * p.seuil_min) :
      p.quantite < p.seuil_min;
    return matchSearch && matchCat && matchStock;
  });
 
  /* ─────────────── helpers ─────────────── */
  const stockBadge = (p) => {
    if (p.quantite < p.seuil_min)                   return { label: 'Rupture',   cls: 'badge-out' };
    if (p.quantite <= (3 * p.seuil_min))           return { label: 'Stock bas', cls: 'badge-low' };
    return                                         { label: 'En stock', cls: 'badge-ok'  };
  };
 
  /* ─────────────── stats ─────────────── */
  const countLow = produits.filter(p => p.quantite >= p.seuil_min && p.quantite <= (3 * p.seuil_min)).length;
  const countOut = produits.filter(p => p.quantite < p.seuil_min).length;
 
  /* ══════════════════════════ RENDER ══════════════════════════ */
  if (loading) return (
    <div className="pm-loader">
      <div className="pm-spinner" />
      <span>Chargement des produits…</span>
    </div>
  );
  if (error) return <div className="pm-error">⚠ {error}</div>;
 
  return (
    <div className="pm-container">
 
      <div className="pm-header">
        <div>
          <h2 className="pm-title">Gestion des Produits</h2>
          <p className="pm-subtitle">
            {readOnly ? '👁 Espace Observateur' : '🛠 Espace Responsable Entrepôt'}
          </p>
        </div>

        <div className="pm-tabs">
           {isGestionnaire(userRoles) && (
             <button className={`tab-link ${activeTab === 'form' ? 'active' : ''}`} onClick={() => setActiveTab('form')}>
               ➕ Ajouter Produit
             </button>
           )}
           <button className={`tab-link ${activeTab === 'list' ? 'active' : ''}`} onClick={() => setActiveTab('list')}>
             📦 Liste Inventaire
           </button>
           {(isGestionnaire(userRoles) || isAdmin(userRoles)) && (
             <button className={`tab-link ${activeTab === 'movements' ? 'active' : ''}`} onClick={() => setActiveTab('movements')}>
               🔄 Mouvements Stock
             </button>
           )}
           <button className={`tab-link ${activeTab === 'rapport' ? 'active' : ''}`} onClick={() => { setActiveTab('rapport'); }}>
             📊 Rapport
           </button>
           {isAdmin(userRoles) && (
             <button className={`tab-link ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
               📜 Historique Actions
             </button>
           )}
        </div>
      </div>
 
      {/* ══ STAT CARDS ══ */}
      <div className="pm-stats-row">
        <div className="pm-stat-card">
          <span className="pm-stat-icon">📦</span>
          <div>
            <p className="pm-stat-val">{produits.length}</p>
            <p className="pm-stat-lbl">Total produits</p>
          </div>
        </div>
        <div className="pm-stat-card warn">
          <span className="pm-stat-icon">⚠️</span>
          <div>
            <p className="pm-stat-val">{countLow}</p>
            <p className="pm-stat-lbl">Stock bas</p>
          </div>
        </div>
        <div className="pm-stat-card danger">
          <span className="pm-stat-icon">🚫</span>
          <div>
            <p className="pm-stat-val">{countOut}</p>
            <p className="pm-stat-lbl">Rupture de stock</p>
          </div>
        </div>
      </div>

      {/* ══ SUCCESS/ERROR MESSAGE ══ */}
      {message && (
        <div className={`pm-message ${message.type}`}>
          <span>{message.text}</span>
          <button className="pm-message-close" onClick={() => setMessage(null)}>&times;</button>
        </div>
      )}

      {/* ══ TOOLBAR ══ */}
      {activeTab === 'list' && (
        <>
      <div className="pm-toolbar">
        <div className="pm-search-wrap">
          <svg className="pm-search-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15"
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            className="pm-search" type="text"
            placeholder="Rechercher par nom, code, catégorie…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && <button className="pm-search-clear" onClick={() => setSearch('')}>×</button>}
        </div>
 
        <select className="pm-filter-select" value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map(c => (
            <option key={c.id} value={String(c.id)}>{c.nom}</option>
          ))}
        </select>
 
        <div className="pm-stock-filters">
          {[
            { val: 'all', label: 'Tous'      },
            { val: 'ok',  label: 'En stock'  },
            { val: 'low', label: 'Stock bas' },
            { val: 'out', label: 'Rupture'   },
          ].map(f => (
            <button
              key={f.val}
              className={`pm-stock-btn filter-${f.val} ${filterStock === f.val ? 'active' : ''}`}
              onClick={() => setFilterStock(f.val)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
 
      {/* ══ TABLE ══ */}
      <div className="pm-table-wrapper">
        <table className="pm-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Catégorie</th>
              <th className="col-center">Qté</th>
              <th className="col-center">Seuil Min</th>
              <th>État</th>
              {/* Colonne Actions uniquement pour gestionnaire */}
              {!readOnly && <th className="col-center">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map(prod => {
              const { label, cls } = stockBadge(prod);
              const selected = detailProd?.id === prod.id;
              return (
                <tr
                  key={prod.id}
                  className={selected ? 'row-selected' : ''}
                  onClick={() => setDetailProd(selected ? null : prod)}
                  style={{ cursor: 'pointer' }}
                >
                  <td className="pm-name-cell">{prod.nom}</td>
                  <td>{prod.categorie || <span className="pm-dash">—</span>}</td>
                  <td className="col-center">
                    <span className={`pm-qty ${prod.quantite <= prod.seuil_min ? 'qty-warn' : ''}`}>
                      {prod.quantite}
                    </span>
                  </td>
                  <td className="col-center pm-seuil">{prod.seuil_min}</td>
                  <td><span className={`pm-badge ${cls}`}>{label}</span></td>
 
                  {/* Actions — gestionnaire uniquement */}
                  {!readOnly && (
                    <td className="col-center" onClick={e => e.stopPropagation()}>
                      <div className="pm-actions">
                        <button className="pm-btn-edit"   onClick={() => openModal(prod)} title="Modifier">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2.5"
                            strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                        </button>
                        <button className="pm-btn-delete" onClick={() => handleDelete(prod)} title="Supprimer">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2.5"
                            strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6l-1 14H6L5 6"/>
                            <path d="M10 11v6"/><path d="M14 11v6"/>
                            <path d="M9 6V4h6v2"/>
                          </svg>
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
 
            {filtered.length === 0 && (
              <tr>
                <td colSpan={readOnly ? 8 : 9}>
                  <div className="pm-empty-state">
                    <span>🔍</span>
                    <p>Aucun produit trouvé</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      {/* ══ HISTORY VIEW (Admin Only) ══ */}
      {activeTab === 'history' && isAdmin(userRoles) && (
        <div className="pm-history-wrapper">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Utilisateur</th>
                <th>Action</th>
                <th>Produit</th>
                <th>Détails</th>
              </tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{new Date(h.date_action).toLocaleString()}</td>
                  <td><strong>{h.user_nom}</strong></td>
                  <td><span className={`hist-action-badge ${h.action}`}>{h.action}</span></td>
                  <td>{h.prod_nom || <span className="text-sub">#supprimé</span>}</td>
                  <td><small>{h.details}</small></td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan="5" className="col-center">Aucun historique</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* ══ MOVEMENTS VIEW ══ */}
      {activeTab === 'movements' && (
        <MovementsView produits={produits} />
      )}

      {/* ══ RAPPORT TOP PRODUITS ══ */}
      {activeTab === 'rapport' && (
        <div className="pm-rapport-wrapper">
          <div className="pm-rapport-header">
            <h3>Rapport des Produits les Plus Demandés</h3>
          </div>

          {/* ── Filtres ── */}
          <div className="pm-rapport-filters">
            <input type="date" className="pm-rf-input" value={rapportFilters.date_from}
              onChange={e => setRapportFilters(f => ({ ...f, date_from: e.target.value }))} />
            <input type="date" className="pm-rf-input" value={rapportFilters.date_to}
              onChange={e => setRapportFilters(f => ({ ...f, date_to: e.target.value }))} />
            <select className="pm-rf-select" value={rapportFilters.statut}
              onChange={e => setRapportFilters(f => ({ ...f, statut: e.target.value }))}>
              <option value="">Tous statuts</option>
              <option value="ACCEPTEE">Acceptée</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="REJETEE">Rejetée</option>
            </select>
            <select className="pm-rf-select" value={rapportFilters.categorie_id}
              onChange={e => setRapportFilters(f => ({ ...f, categorie_id: e.target.value }))}>
              <option value="">Toutes catégories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
            <select className="pm-rf-select" value={rapportFilters.limit}
              onChange={e => setRapportFilters(f => ({ ...f, limit: e.target.value }))}>
              <option value={5}>Top 5</option>
              <option value={10}>Top 10</option>
              <option value={20}>Top 20</option>
              <option value={50}>Top 50</option>
            </select>
            <button className="pm-rf-btn" onClick={fetchRapport}>Actualiser</button>
          </div>

          {rapportLoading ? (
            <div className="pm-loader"><div className="pm-spinner" /><p>Chargement...</p></div>
          ) : rapportData.length === 0 ? (
            <p className="pm-empty-state">Aucune donnée pour les filtres sélectionnés</p>
          ) : (
            <>
              {/* ── Cartes résumé ── */}
              {rapportResume && (
                <div className="pm-rapport-stats">
                  <div className="pm-rs-card">
                    <span className="pm-rs-val">{rapportResume.somme_nombre_demandes}</span>
                    <span className="pm-rs-lbl">Demandes</span>
                  </div>
                  <div className="pm-rs-card">
                    <span className="pm-rs-val">{rapportData.length}</span>
                    <span className="pm-rs-lbl">Produits</span>
                  </div>
                  <div className="pm-rs-card">
                    <span className="pm-rs-val">{rapportResume.somme_quantite_totale}</span>
                    <span className="pm-rs-lbl">Qté totale demandée</span>
                  </div>
                </div>
              )}

              {/* ── Bar Chart ── */}
              <div className="pm-rapport-chart">
                <ResponsiveContainer width="100%" height={Math.max(250, rapportData.length * 40)}>
                  <BarChart data={rapportData} layout="vertical" margin={{ left: 120, right: 30, top: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="nom" width={120} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value, name) => {
                      if (name === 'quantite_totale_demandee') return [value, 'Qté demandée'];
                      return [value, name];
                    }} />
                    <Bar dataKey="quantite_totale_demandee" fill="#7c3aed" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* ── Tableau ── */}
              <div className="pm-rapport-table-wrap">
                <table className="pm-table pm-rapport-table">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Code</th>
                      <th>Catégorie</th>
                      <th>Qté demandée</th>
                      <th>Nb demandes</th>
                      <th>Moyenne</th>
                      <th>Stock actuel</th>
                      <th>Dernière demande</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rapportData.map((r, i) => (
                      <tr key={r.id}>
                        <td><span className="pm-rank">{i + 1}</span> {r.nom}</td>
                        <td>{r.code || '—'}</td>
                        <td>{r.categorie_nom || '—'}</td>
                        <td className="pm-qt-highlight">{r.quantite_totale_demandee}</td>
                        <td>{r.nombre_demandes}</td>
                        <td>{r.moyenne_quantite}</td>
                        <td className={r.stock_actuel <= 0 ? 'pm-stock-out' : ''}>{r.stock_actuel}</td>
                        <td>{new Date(r.derniere_demande).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ══ FORM VIEW (Gestionnaire Only) ══ */}
      {activeTab === 'form' && isGestionnaire(userRoles) && (
        <div className="pm-form-tab-wrapper">
          <div className="pm-form-card">
            <h3 className="form-title">Nouveau Produit</h3>
            <form onSubmit={handleSubmit} className="pm-form">
                {/* Copie du contenu du modal pour avoir le formulaire en plein écran */}
                {formError && <div className="pm-form-error">⚠ {formError}</div>}
                <div className="pm-form-row">
                  <div className="pm-form-group">
                    <label>Nom <span className="req">*</span></label>
                    <input type="text" value={formData.nom} onChange={e => setFormData({ ...formData, nom: e.target.value })} required />
                  </div>
                  <div className="pm-form-group">
                    <label>Catégorie</label>
                    <select value={formData.categorie_id} onChange={e => setFormData({ ...formData, categorie_id: e.target.value })}>
                      <option value="">— Sélectionner —</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                    </select>
                  </div>
                </div>
                <div className="pm-form-row">
                  <div className="pm-form-group">
                    <label>Seuil Min</label>
                    <input type="number" value={formData.seuil_min} onChange={e => setFormData({ ...formData, seuil_min: e.target.value })} />
                  </div>
                </div>
                <div className="pm-modal-actions">
                  <button type="submit" className="pm-btn-submit" disabled={submitting}>
                    {submitting ? 'Envoi...' : 'Ajouter le produit'}
                  </button>
                </div>
            </form>
          </div>
        </div>
      )}
 
      {(search || filterCat || filterStock !== 'all') && (
        <p className="pm-results-count">
          {filtered.length} résultat{filtered.length !== 1 ? 's' : ''} sur {produits.length}
        </p>
      )}
 
      {/* ══ DETAIL PANEL (lecture seule pour tous) ══ */}
      {detailProd && (
        <div className="pm-detail-panel">
          <div className="pm-detail-header">
            <div>
              <h3>{detailProd.nom}</h3>
              {detailProd.code && <code className="pm-detail-code">{detailProd.code}</code>}
            </div>
            <button className="pm-detail-close" onClick={() => setDetailProd(null)}>×</button>
          </div>
 
          <div className="pm-detail-grid">
            <div className="pm-detail-item">
              <span>Catégorie</span>
              <strong>{detailProd.categorie || '—'}</strong>
            </div>
            <div className="pm-detail-item">
              <span>Quantité en stock</span>
              <strong className={detailProd.quantite <= detailProd.seuil_min ? 'text-warn' : ''}>
                {detailProd.quantite} unités
              </strong>
            </div>
            <div className="pm-detail-item">
              <span>Seuil minimum</span>
              <strong>{detailProd.seuil_min} unités</strong>
            </div>
            <div className="pm-detail-item">
              <span>État du stock</span>
              <strong>
                <span className={`pm-badge ${stockBadge(detailProd).cls}`}>
                  {stockBadge(detailProd).label}
                </span>
              </strong>
            </div>
          </div>
 
          {/* Boutons d'action dans le panel — gestionnaire uniquement */}
          {!readOnly && (
            <div className="pm-detail-footer">
              <button className="pm-detail-edit-btn" onClick={() => openModal(detailProd)}>
                ✎ Modifier
              </button>
              <button className="pm-detail-del-btn" onClick={() => handleDelete(detailProd)}>
                Supprimer
              </button>
            </div>
          )}
        </div>
      )}
 
      {/* ══ MODAL ADD / EDIT — gestionnaire uniquement ══ */}
      {isModalOpen && !readOnly && (
        <div
          className="pm-modal-overlay"
          onClick={e => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div className="pm-modal">
            <div className="pm-modal-header">
              <h3>{editingProd ? '✎ Modifier le produit' : '+ Nouveau produit'}</h3>
              <button className="pm-close-btn" onClick={closeModal}>×</button>
            </div>
 
            <form onSubmit={handleSubmit} className="pm-form">
 
              {formError && <div className="pm-form-error">⚠ {formError}</div>}
 
              <div className="pm-form-row">
                <div className="pm-form-group">
                  <label>Nom du produit <span className="req">*</span></label>
                  <input
                    type="text" placeholder="Ex : Écran Dell 24 pouces"
                    value={formData.nom}
                    onChange={e => setFormData({ ...formData, nom: e.target.value })}
                    required
                  />
                </div>
                <div className="pm-form-group">
                  <label>Catégorie</label>
                  <select
                    value={formData.categorie_id}
                    onChange={e => setFormData({ ...formData, categorie_id: e.target.value })}
                  >
                    <option value="">— Sélectionner —</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                  </select>
                </div>
              </div>
 
              <div className="pm-form-row">
                <div className="pm-form-group">
                  <label>Seuil minimum</label>
                  <input type="number" min="0" placeholder="0"
                    value={formData.seuil_min}
                    onChange={e => setFormData({ ...formData, seuil_min: e.target.value })}
                  />
                </div>
              </div>
 
              {/* Alerte stock temps réel */}
              {formData.quantite !== '' && formData.seuil_min !== '' && (
                Number(formData.quantite) === 0 ? (
                  <div className="pm-alert danger">🚫 Ce produit sera en rupture de stock.</div>
                ) : Number(formData.quantite) <= Number(formData.seuil_min) ? (
                  <div className="pm-alert warn">⚠ Quantité inférieure ou égale au seuil minimum.</div>
                ) : (
                  <div className="pm-alert ok">✅ Stock suffisant.</div>
                )
              )}
 
              <div className="pm-modal-actions">
                <button type="button" className="pm-btn-cancel" onClick={closeModal}>Annuler</button>
                <button type="submit" className="pm-btn-submit" disabled={submitting}>
                  {submitting ? 'Enregistrement…' : (editingProd ? 'Sauvegarder' : 'Créer le produit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
 
    </div>
  );
};
 
export default ProduitsManagement;
