import { useState } from 'react';

const MovementsFilters = ({ filters, onFilterChange, produits }) => {
  const [local, setLocal] = useState({
    produit_id: filters.produit_id || '',
    type: filters.type || '',
    date_from: filters.date_from || '',
    date_to: filters.date_to || '',
  });

  const handleChange = (key, value) => {
    setLocal(prev => ({ ...prev, [key]: value }));
  };

  const applyFilters = () => {
    onFilterChange({ ...local, page: 1 });
  };

  const resetFilters = () => {
    const cleared = { produit_id: '', type: '', date_from: '', date_to: '' };
    setLocal(cleared);
    onFilterChange({ ...cleared, page: 1 });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') applyFilters();
  };

  return (
    <div className="movements-filters">
      <div className="filter-group">
        <label>📅 Du</label>
        <input
          type="date"
          value={local.date_from}
          onChange={e => handleChange('date_from', e.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className="filter-group">
        <label>📅 Au</label>
        <input
          type="date"
          value={local.date_to}
          onChange={e => handleChange('date_to', e.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className="filter-group">
        <label>🔽 Type</label>
        <select value={local.type} onChange={e => handleChange('type', e.target.value)}>
          <option value="">Tous</option>
          <option value="ENTREE">📥 Entrée</option>
          <option value="SORTIE">📤 Sortie</option>
        </select>
      </div>

      <div className="filter-group">
        <label>🔍 Produit</label>
        <select value={local.produit_id} onChange={e => handleChange('produit_id', e.target.value)}>
          <option value="">Tous les produits</option>
          {produits.map(p => (
            <option key={p.id} value={p.id}>{p.nom}</option>
          ))}
        </select>
      </div>

      <div className="filter-actions">
        <button className="filter-btn filter-apply" onClick={applyFilters}>🔍 Appliquer</button>
        <button className="filter-btn filter-reset" onClick={resetFilters}>❌ Réinitialiser</button>
      </div>
    </div>
  );
};

export default MovementsFilters;
