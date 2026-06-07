import React, { useState } from 'react';
import QRScanner from './QRScanner';
import '../styles/ProductTracking.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE;

const ProductTracking = () => {
    const [unitInfo, setUnitInfo] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [scanMessage, setScanMessage] = useState(null);

    const handleScan = async (decodedText) => {
        if (loading) return;
        try {
            setLoading(true);
            setError(null);
            setScanMessage(null);
            
            const qrData = JSON.parse(decodedText);
            const token = localStorage.getItem('accessToken');

            // 1. Process Scan
            const response = await fetch(`${API}/tracking/scan`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}` 
                },
                body: JSON.stringify({
                    qr_data: qrData,
                    location: 'Entrepôt Central'
                })
            });

            const scanData = await response.json();
            if (!response.ok) throw new Error(scanData.message || 'Erreur lors du scan');

            setScanMessage(scanData.message);
            
            // 2. Fetch History
            const historyResponse = await fetch(`${API}/tracking/units/${qrData.id}/history`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const historyData = await historyResponse.json();
            if (!historyResponse.ok) throw new Error(historyData.message || 'Erreur lors de la récupération de l\'historique');

            setUnitInfo(historyData.unit);
            setHistory(historyData.history);

        } catch (err) {
            console.error(err);
            setError(err.message || 'Format de QR Code invalide');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="tracking-container">
            <div className="tracking-header">
                <h2 className="section-title">🔍 Suivi du Cycle de Vie</h2>
                <p className="section-subtitle">Scannez un QR code interne pour mettre à jour le statut et voir l'historique.</p>
            </div>

            <div className="tracking-grid">
                <div className="scanner-card">
                    <QRScanner onScanSuccess={handleScan} />
                    {loading && <div className="loading-overlay"><div className="mini-spinner"></div></div>}
                </div>

                <div className="info-card">
                    {!unitInfo && !error && !loading && (
                        <div className="empty-state">
                            <div className="empty-icon">📷</div>
                            <p>En attente d'un scan...</p>
                        </div>
                    )}

                    {error && <div className="status-error">⚠️ {error}</div>}
                    {scanMessage && <div className="status-success">✅ {scanMessage}</div>}

                    {unitInfo && (
                        <div className="unit-data">
                            <div className="data-header">
                                <span className="unit-tag">UNIT-ID: {unitInfo.unit_uuid.substring(0, 8)}</span>
                                <h3 className="prod-name">{unitInfo.product_name}</h3>
                            </div>

                            <div className="current-status-badge">
                                <span className="label">Statut Actuel:</span>
                                <span className={`badge ${unitInfo.current_status.toLowerCase().replace(' ', '-')}`}>
                                    {unitInfo.current_status}
                                </span>
                            </div>

                            {unitInfo.snapshot_data && (
                                <div className="handover-info-card">
                                    <h4>📋 Détails de l'Affectation</h4>
                                    <div className="handover-grid">
                                        <div className="grid-item">
                                            <span className="lbl">Demandé par:</span>
                                            <span className="val">{JSON.parse(unitInfo.snapshot_data).requested_by}</span>
                                        </div>
                                        <div className="grid-item">
                                            <span className="lbl">Date de remise:</span>
                                            <span className="val">{new Date(JSON.parse(unitInfo.snapshot_data).handover_date).toLocaleString()}</span>
                                        </div>
                                        <div className="grid-item">
                                            <span className="lbl">Remis par:</span>
                                            <span className="val">{JSON.parse(unitInfo.snapshot_data).verified_by}</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="timeline-container">
                                <h4>Historique de suivi</h4>
                                <div className="timeline">
                                    {history.map((log, idx) => (
                                        <div key={log.id} className="timeline-item">
                                            <div className="timeline-dot"></div>
                                            <div className="timeline-content">
                                                <div className="time">{new Date(log.timestamp).toLocaleString('fr-FR')}</div>
                                                <div className="status">{log.status}</div>
                                                <div className="location">📍 {log.location}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductTracking;
