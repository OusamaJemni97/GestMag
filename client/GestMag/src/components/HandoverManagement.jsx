import React, { useState, useEffect, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import '../styles/HandoverManagement.css';

import { API_BASE } from '../services/config.js';

const API_TRACKING = API_BASE + '/tracking';
const API_DEMANDES = API_BASE + '/demandes';

const groupByCreatedAt = (arr) => {
  const groups = {};
  for (const d of arr) {
    const key = d.created_at;
    if (!groups[key]) groups[key] = [];
    groups[key].push(d);
  }
  return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
};

const HandoverManagement = () => {
  const [demandes, setDemandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [generatedQR, setGeneratedQR] = useState(null);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null); // { ids: number[] }
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSending, setRejectSending] = useState(false);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
  });

  useEffect(() => {
    fetchDemandes();
  }, []);

  const fetchDemandes = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_DEMANDES}`, { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) {
        setDemandes(data.data || []);
      } else {
        setError(data.message || 'Erreur de chargement');
      }
    } catch {
      setError('Erreur lors du chargement des demandes');
    } finally {
      setLoading(false);
    }
  };

  const batchAction = async (ids, statut, comment) => {
    try {
      setError(null);
      await Promise.all(
        ids.map((id) =>
          fetch(`${API_DEMANDES}/${id}/statut`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ statut, commentaire_admin: comment || null }),
          })
        )
      );
      const label = statut === 'ACCEPTEE' ? 'approuvée(s)' : 'rejetée(s)';
      setSuccessMsg(`${ids.length} demande(s) ${label} avec succès`);
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchDemandes();
    } catch {
      setError('Erreur réseau lors du traitement groupé');
    }
  };

  const handleRejectClick = (ids) => {
    setRejectTarget({ ids });
    setRejectReason('');
    setError(null);
  };

  const handleRejectConfirm = async () => {
    if (!rejectReason.trim()) {
      setError('Veuillez saisir un motif de rejet');
      return;
    }
    setRejectSending(true);
    await batchAction(rejectTarget.ids, 'REJETEE', rejectReason.trim());
    setRejectSending(false);
    setRejectTarget(null);
    setRejectReason('');
  };

  const handleGenerateQR = async (demandeId, produitId) => {
    try {
      setError(null);
      const res = await fetch(`${API_TRACKING}/deliveries/generate-handover`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          demande_id: demandeId,
          produit_id: produitId,
          location: 'Bureau de Remise',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setGeneratedQR(data);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Erreur lors de la génération du QR Code');
    }
  };

  const pendingGroups = useMemo(
    () => groupByCreatedAt(demandes.filter((d) => d.statut === 'EN_ATTENTE')),
    [demandes]
  );
  const approvedGroups = useMemo(
    () => groupByCreatedAt(demandes.filter((d) => d.statut === 'ACCEPTEE')),
    [demandes]
  );

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="handover-container">
      <div className="handover-header">
        <h2 className="section-title">Remise et Génération de QR</h2>
        <p className="section-subtitle">
          Gérez la remise des produits approuvés et imprimez les étiquettes de suivi.
        </p>
      </div>

      {error && (
        <div className="handover-message error">
          {error}
          <button className="handover-message-close" onClick={() => setError(null)}>
            &times;
          </button>
        </div>
      )}
      {successMsg && (
        <div className="handover-message success">
          {successMsg}
          <button className="handover-message-close" onClick={() => setSuccessMsg(null)}>
            &times;
          </button>
        </div>
      )}

      <div className="handover-content">
        {loading ? (
          <div className="handover-loader">
            <div className="handover-spinner" />
            <p>Chargement des demandes...</p>
          </div>
        ) : (
          <>
            {/* ── Demandes en attente (groupées) ── */}
            <div className="requests-list-card">
              <h3>Demandes en attente d'approbation</h3>
              {pendingGroups.length === 0 ? (
                <p className="empty-msg">Aucune demande en attente.</p>
              ) : (
                pendingGroups.map(([ts, items]) => (
                  <div key={ts} className="request-group-card">
                    <div className="request-group-header">
                      <span className="request-group-user">
                        {items[0].demandeur_prenom} {items[0].demandeur_nom}
                      </span>
                      <span className="request-group-date">{formatDate(ts)}</span>
                    </div>
                    <table className="request-group-table">
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Qté</th>
                          <th>Justification</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((d) => (
                          <tr key={d.id}>
                            <td>{d.product_name}</td>
                            <td>{d.quantite}</td>
                            <td className="demande-justif-cell">{d.justification || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="request-group-actions">
                      <button
                        className="btn-approve"
                        onClick={() => batchAction(items.map((d) => d.id), 'ACCEPTEE')}
                      >
                        Approuver tout ({items.length})
                      </button>
                      <button
                        className="btn-reject"
                        onClick={() => handleRejectClick(items.map((d) => d.id))}
                      >
                        Rejeter tout ({items.length})
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ── Demandes approuvées (groupées) ── */}
            <div className="requests-list-card" style={{ marginTop: '24px' }}>
              <h3>Demandes approuvées - Prêtes pour remise</h3>
              {approvedGroups.length === 0 ? (
                <p className="empty-msg">Aucune demande approuvée en attente de remise.</p>
              ) : (
                approvedGroups.map(([ts, items]) => (
                  <div key={ts} className="request-group-card">
                    <div className="request-group-header">
                      <span className="request-group-user">
                        {items[0].demandeur_prenom} {items[0].demandeur_nom}
                      </span>
                      <span className="request-group-date">{formatDate(ts)}</span>
                    </div>
                    <table className="request-group-table">
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Qté</th>
                          <th>Stock</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((d) => (
                          <tr key={d.id}>
                            <td>{d.product_name}</td>
                            <td>{d.quantite}</td>
                            <td>{d.stock_quantite}</td>
                            <td>
                              <button
                                className="btn-generate"
                                onClick={() => setSelectedGroup(d)}
                              >
                                Générer QR
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Modal de rejet ── */}
      {rejectTarget && (
        <div className="handover-modal-overlay">
          <div className="handover-modal handover-reject-modal">
            <div className="modal-header">
              <h3>Rejeter {rejectTarget.ids.length} demande(s)</h3>
              <button onClick={() => { setRejectTarget(null); setRejectReason(''); }}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <label className="reject-label">Motif du rejet :</label>
              <textarea
                className="reject-textarea"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                placeholder="Expliquez la raison du rejet..."
                autoFocus
              />
              <div className="reject-actions">
                <button
                  className="btn-reject"
                  onClick={handleRejectConfirm}
                  disabled={rejectSending}
                >
                  {rejectSending ? 'Envoi...' : 'Confirmer le rejet'}
                </button>
                <button
                  className="btn-cancel"
                  onClick={() => { setRejectTarget(null); setRejectReason(''); }}
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal QR ── */}
      {selectedGroup && (
        <div className="handover-modal-overlay">
          <div className="handover-modal">
            <div className="modal-header">
              <h3>Remise - {selectedGroup.product_name}</h3>
              <button
                onClick={() => {
                  setSelectedGroup(null);
                  setGeneratedQR(null);
                }}
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              {!generatedQR ? (
                <>
                  <p>Produit à remettre :</p>
                  <div className="products-to-handover">
                    <div className="handover-prod-row">
                      <span className="handover-prod-name">
                        {selectedGroup.product_name}
                      </span>
                      <span className="handover-prod-qty">
                        Qté: {selectedGroup.quantite}
                      </span>
                      <span className="handover-prod-stock">
                        Stock: {selectedGroup.stock_quantite}
                      </span>
                      <button
                        className="btn-generate"
                        onClick={() =>
                          handleGenerateQR(selectedGroup.id, selectedGroup.produit_id)
                        }
                      >
                        Générer QR & Remettre
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="generated-qr-view">
                  <div className="qr-grid">
                    {generatedQR.qr_list.map((qr, idx) => (
                      <div
                        key={qr.unit_uuid}
                        className="qr-card"
                        id={idx === 0 ? 'printable-qr' : ''}
                      >
                        <QRCodeSVG value={JSON.stringify(qr.qr_data)} size={130} />
                        <div className="qr-labels">
                          <strong>{qr.product_name}</strong>
                          <span className="qr-unit-label">{qr.label}</span>
                          <span className="qr-uuid">
                            {qr.unit_uuid.substring(0, 12)}...
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="qr-actions">
                    <button className="btn-print" onClick={() => window.print()}>
                      Imprimer toutes les étiquettes
                    </button>
                    <button
                      className="btn-done"
                      onClick={() => {
                        setSelectedGroup(null);
                        setGeneratedQR(null);
                        fetchDemandes();
                      }}
                    >
                      Terminer
                    </button>
                  </div>
                  <p className="hint">
                    Collez chaque étiquette QR sur son unité respective avant remise.
                  </p>
                </div>
              )}
              {error && <p className="error-msg">{error}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HandoverManagement;
