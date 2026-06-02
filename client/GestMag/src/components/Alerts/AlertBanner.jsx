import { useState, useEffect } from 'react';
import { fetchLowStockProducts } from '../../services/alertApi.js';

const AlertBanner = ({ onViewAlerts }) => {
  const [products, setProducts] = useState([]);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchLowStockProducts();
        setProducts(data.data || []);
      } catch {
        // silent
      }
    };
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  if (dismissed || products.length === 0) return null;

  const outOfStock = products.filter(p => p.quantite === 0);
  const lowStock = products.filter(p => p.quantite > 0 && p.quantite < p.seuil_min);

  return (
    <div className="alert-banner">
      <div className="alert-banner-content">
        <span className="alert-banner-icon">⚠️</span>
        <div className="alert-banner-text">
          <strong>{products.length} produit(s) sous le seuil minimum</strong>
          {outOfStock.length > 0 && (
            <span className="alert-banner-detail"> — {outOfStock.length} en rupture de stock</span>
          )}
          {lowStock.length > 0 && (
            <span className="alert-banner-detail"> — {lowStock.length} en stock bas</span>
          )}
        </div>
      </div>
      <div className="alert-banner-actions">
        <button className="alert-banner-btn" onClick={onViewAlerts}>Voir les alertes</button>
        <button className="alert-banner-close" onClick={() => setDismissed(true)}>✕</button>
      </div>
    </div>
  );
};

export default AlertBanner;
