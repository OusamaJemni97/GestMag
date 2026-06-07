import { useState, useEffect } from 'react';
import '../styles/ProduitsManagement.css'; // Re-use styles
import { API_BASE } from '../services/config.js';

const API = API_BASE + '/gestionProduits/produits';

const EtatStock = () => {
    const [produits, setProduits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        const token = localStorage.getItem('accessToken');
        fetch(API, { headers: { Authorization: `Bearer ${token}` } })
            .then(res => res.json())
            .then(data => {
                if (data.success) setProduits(data.data);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const filtered = produits.filter(p => {
        if (filter === 'low') return p.quantite >= p.seuil_min && p.quantite <= (3 * p.seuil_min);
        if (filter === 'out') return p.quantite < p.seuil_min;
        return true;
    });

    const stockBadge = (p) => {
        if (p.quantite < p.seuil_min)                   return { label: 'Rupture',   cls: 'badge-out' };
        if (p.quantite <= (3 * p.seuil_min))           return { label: 'Stock bas', cls: 'badge-low' };
        return                                         { label: 'En stock', cls: 'badge-ok'  };
    };

    if (loading) return <div className="dash-loader"><div className="dash-spinner" /></div>;

    return (
        <div className="pm-container">
            <div className="pm-header">
                <div>
                    <h2 className="pm-title">État de Stock Détaillé</h2>
                    <p className="pm-subtitle">Rapport complet de l'inventaire actuel</p>
                </div>
                <div className="pm-stock-filters">
                    <button className={`pm-stock-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>Tous</button>
                    <button className={`pm-stock-btn ${filter === 'low' ? 'active' : ''}`} onClick={() => setFilter('low')}>Stock Bas</button>
                    <button className={`pm-stock-btn ${filter === 'out' ? 'active' : ''}`} onClick={() => setFilter('out')}>Rupture</button>
                </div>
            </div>

            <div className="pm-table-wrapper">
                <table className="pm-table">
                    <thead>
                        <tr>
                            <th>Code</th>
                            <th>Produit</th>
                            <th>Catégorie</th>
                            <th className="col-center">Quantité</th>
                            <th className="col-center">Seuil</th>
                            <th>État</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(p => {
                            const { label, cls } = stockBadge(p);
                            return (
                                <tr key={p.id}>
                                    <td><code>{p.code}</code></td>
                                    <td><strong>{p.nom}</strong></td>
                                    <td>{p.categorie}</td>
                                    <td className="col-center">{p.quantite}</td>
                                    <td className="col-center">{p.seuil_min}</td>
                                    <td><span className={`pm-badge ${cls}`}>{label}</span></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default EtatStock;
