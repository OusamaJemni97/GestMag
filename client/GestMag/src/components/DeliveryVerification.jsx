import React, { useState } from 'react';
import QRScanner from './QRScanner';
import '../styles/DeliveryVerification.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE;

const DeliveryVerification = () => {
    const [verificationData, setVerificationData] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleVerify = async (decodedText) => {
        if (loading) return;
        try {
            setLoading(true);
            setError(null);
            setVerificationData(null);
            
            const finalQR = JSON.parse(decodedText);
            const token = localStorage.getItem('accessToken');

            const response = await fetch(`${API}/tracking/deliveries/verify`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}` 
                },
                body: JSON.stringify(finalQR)
            });

            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Échec de la vérification');

            setVerificationData(result.data);
        } catch (err) {
            console.error(err);
            setError(err.message || 'Signature invalide ou QR corrompu');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="verify-container">
            <div className="verify-header">
                <h2 className="section-title">🛡️ Vérification de Livraison</h2>
                <p className="section-subtitle">Validez l'authenticité du certificat de livraison via la signature HMAC.</p>
            </div>

            <div className="verify-grid">
                <div className="scanner-section">
                    <div className="scanner-card">
                        <QRScanner onScanSuccess={handleVerify} />
                    </div>
                </div>

                <div className="result-section">
                    {!verificationData && !error && (
                        <div className="verify-placeholder">
                            <div className="pulse-icon">🛡️</div>
                            <p>Scannez le QR de sortie pour vérifier l'intégrité des données.</p>
                        </div>
                    )}

                    {error && (
                        <div className="verify-card error">
                            <div className="card-header">
                                <span className="error-icon">❌</span>
                                <h3>Échec de la vérification</h3>
                            </div>
                            <p className="error-msg">{error}</p>
                            <div className="warning-note">Attention: Les données pourraient avoir été modifiées.</div>
                        </div>
                    )}

                    {verificationData && (
                        <div className="verify-card success">
                            <div className="success-badge">✅ Signature Authentifiée</div>
                            
                            <div className="snapshot-details">
                                <div className="detail-item">
                                    <label>Produit</label>
                                    <div className="val">{verificationData.product_name}</div>
                                </div>
                                <div className="detail-item">
                                    <label>Référence</label>
                                    <div className="val">#{verificationData.product_code}</div>
                                </div>
                                <div className="detail-divider"></div>
                                <div className="detail-item">
                                    <label>Livré à</label>
                                    <div className="val">{verificationData.delivered_to}</div>
                                </div>
                                <div className="detail-item">
                                    <label>Date</label>
                                    <div className="val">{new Date(verificationData.delivery_date).toLocaleString('fr-FR')}</div>
                                </div>
                                <div className="detail-item">
                                    <label>Lieu</label>
                                    <div className="val">{verificationData.location}</div>
                                </div>
                                <div className="detail-item">
                                    <label>Vérifié par</label>
                                    <div className="val admin">{verificationData.verified_by}</div>
                                </div>
                            </div>
                            
                            <div className="security-footer">
                                🔐 Signé avec HMAC-SHA256
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DeliveryVerification;
