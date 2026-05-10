import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import '../styles/HandoverManagement.css';

const API_TRACKING = 'http://localhost:5000/api/tracking';
const API_DEMANDES = 'http://localhost:5000/api/demandes';

const HandoverManagement = () => {
    const [demandes, setDemandes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedItem, setSelectedItem] = useState(null);
    const [generatedQR, setGeneratedQR] = useState(null);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);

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
        } catch (err) {
            setError('Erreur lors du chargement des demandes');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (id) => {
        try {
            setError(null);
            const res = await fetch(`${API_DEMANDES}/${id}/statut`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify({ statut: 'ACCEPTEE' }),
            });
            const data = await res.json();
            if (res.ok) {
                setSuccessMsg('Demande approuvée avec succès');
                setTimeout(() => setSuccessMsg(null), 3000);
                fetchDemandes();
            } else {
                setError(data.message || 'Erreur lors de l\'approbation');
            }
        } catch (err) {
            setError('Erreur réseau');
        }
    };

    const handleReject = async (id) => {
        try {
            setError(null);
            const res = await fetch(`${API_DEMANDES}/${id}/statut`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify({ statut: 'REJETEE' }),
            });
            const data = await res.json();
            if (res.ok) {
                setSuccessMsg('Demande rejetée');
                setTimeout(() => setSuccessMsg(null), 3000);
                fetchDemandes();
            } else {
                setError(data.message || 'Erreur lors du rejet');
            }
        } catch (err) {
            setError('Erreur réseau');
        }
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
                    location: 'Bureau de Remise'
                })
            });

            const data = await res.json();
            if (res.ok) {
                setGeneratedQR(data);
            } else {
                setError(data.message);
            }
        } catch (err) {
            setError('Erreur lors de la génération du QR Code');
        }
    };

    const pendingDemandes = demandes.filter(d => d.statut === 'EN_ATTENTE');
    const approvedDemandes = demandes.filter(d => d.statut === 'ACCEPTEE');

    const statusBadge = (statut) => {
        const map = {
            EN_ATTENTE: { label: 'En attente', cls: 'badge-pending' },
            ACCEPTEE: { label: 'Approuvée', cls: 'badge-approved' },
            REJETEE: { label: 'Rejetée', cls: 'badge-rejected' },
        };
        const s = map[statut] || { label: statut, cls: 'badge-pending' };
        return <span className={`status-badge ${s.cls}`}>{s.label}</span>;
    };

    return (
        <div className="handover-container">
            <div className="handover-header">
                <h2 className="section-title"> Remise et Génération de QR</h2>
                <p className="section-subtitle">Gérez la remise des produits approuvés et imprimez les étiquettes de suivi.</p>
            </div>

            {error && (
                <div className="handover-message error">
                    {error}
                    <button className="handover-message-close" onClick={() => setError(null)}>&times;</button>
                </div>
            )}
            {successMsg && (
                <div className="handover-message success">
                    {successMsg}
                    <button className="handover-message-close" onClick={() => setSuccessMsg(null)}>&times;</button>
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
                        {/* ── Demandes en attente ── */}
                        <div className="requests-list-card">
                            <h3>Demandes en attente d'approbation</h3>
                            {pendingDemandes.length === 0 ? (
                                <p className="empty-msg">Aucune demande en attente.</p>
                            ) : (
                                <div className="requests-grid">
                                    {pendingDemandes.map(d => (
                                        <div key={d.id} className="request-item-card">
                                            <div className="req-info">
                                                <span className="req-id">#DEM-{d.id}</span>
                                                <span className="req-user"> {d.demandeur_prenom} {d.demandeur_nom}</span>
                                            </div>
                                            <div className="req-details">
                                                <span className="req-product">{d.product_name}</span>
                                                <span className="req-qty">Qté: {d.quantite}</span>
                                            </div>
                                            <div className="req-actions">
                                                <button
                                                    className="btn-approve"
                                                    onClick={() => handleApprove(d.id)}
                                                >
                                                    Approuver
                                                </button>
                                                <button
                                                    className="btn-reject"
                                                    onClick={() => handleReject(d.id)}
                                                >
                                                    Rejeter
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* ── Demandes approuvées ── */}
                        <div className="requests-list-card" style={{ marginTop: '24px' }}>
                            <h3>Demandes approuvées - Prêtes pour remise</h3>
                            {approvedDemandes.length === 0 ? (
                                <p className="empty-msg">Aucune demande approuvée en attente de remise.</p>
                            ) : (
                                <div className="requests-grid">
                                    {approvedDemandes.map(d => (
                                        <div key={d.id} className="request-item-card">
                                            <div className="req-info">
                                                <span className="req-id">#DEM-{d.id}</span>
                                                <span className="req-user"> {d.demandeur_prenom} {d.demandeur_nom}</span>
                                            </div>
                                            <div className="req-details">
                                                <span className="req-product">{d.product_name}</span>
                                                <span className="req-qty">Qté: {d.quantite}</span>
                                            </div>
                                            <div className="req-actions">
                                                <button
                                                    className="btn-generate"
                                                    onClick={() => setSelectedItem(d)}
                                                >
                                                    Générer QR
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* ── Modal QR ── */}
            {selectedItem && (
                <div className="handover-modal-overlay">
                    <div className="handover-modal">
                        <div className="modal-header">
                            <h3>Remise - Demande #{selectedItem.id}</h3>
                            <button onClick={() => { setSelectedItem(null); setGeneratedQR(null); }}>×</button>
                        </div>
                        <div className="modal-body">
                            {!generatedQR ? (
                                <>
                                    <p>Produit à remettre :</p>
                                    <div className="products-to-handover">
                                        <div className="handover-prod-row">
                                            <span className="handover-prod-name">{selectedItem.product_name}</span>
                                            <span className="handover-prod-qty">Qté: {selectedItem.quantite}</span>
                                            <button
                                                className="btn-generate"
                                                onClick={() => handleGenerateQR(selectedItem.id, selectedItem.produit_id)}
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
                                            <div key={qr.unit_uuid} className="qr-card" id={idx === 0 ? 'printable-qr' : ''}>
                                                <QRCodeSVG value={JSON.stringify(qr.qr_data)} size={130} />
                                                <div className="qr-labels">
                                                    <strong>{qr.product_name}</strong>
                                                    <span className="qr-unit-label">{qr.label}</span>
                                                    <span className="qr-uuid">{qr.unit_uuid.substring(0, 12)}...</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="qr-actions">
                                        <button className="btn-print" onClick={() => window.print()}> Imprimer toutes les étiquettes</button>
                                        <button className="btn-done" onClick={() => { setSelectedItem(null); setGeneratedQR(null); fetchDemandes(); }}>Terminer</button>
                                    </div>
                                    <p className="hint">Collez chaque étiquette QR sur son unité respective avant remise.</p>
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
