import { useState, useEffect } from 'react';
import { fetchUnresolvedCount } from '../../services/alertApi.js';

const AlertBadge = ({ onAlertCountChange, onClick }) => {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadCount = async () => {
    try {
      const data = await fetchUnresolvedCount();
      setCount(data.count);
      if (onAlertCountChange) onAlertCountChange(data.count);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCount();
    const interval = setInterval(loadCount, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return null;

  return (
    <button className="alert-badge-btn" onClick={onClick} title="Voir les alertes">
      <span className="alert-badge-icon">🔔</span>
      {count > 0 && <span className="alert-badge-count">{count > 99 ? '99+' : count}</span>}
    </button>
  );
};

export default AlertBadge;
