const API = 'http://localhost:5000/api/gestionProduits';

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
});

const buildQuery = (filters) => {
  const params = new URLSearchParams();
  if (filters.produit_id) params.set('produit_id', filters.produit_id);
  if (filters.type) params.set('type', filters.type);
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

const handleExport = (format, filters) => {
  const query = buildQuery(filters);
  const url = `${API}/movements/export/${format}${query}`;

  const a = document.createElement('a');
  a.style.display = 'none';
  document.body.appendChild(a);

  fetch(url, { headers: authHeaders() })
    .then(async res => {
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`${res.status} ${res.statusText}${text ? ': ' + text : ''}`);
      }
      return res.blob();
    })
    .then(blob => {
      const blobUrl = URL.createObjectURL(blob);
      a.href = blobUrl;
      a.download = `mouvements_stock.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
    })
    .catch(err => {
      document.body.removeChild(a);
      alert(`❌ Erreur d'export (${format.toUpperCase()}): ${err.message}`);
    });
};

const MovementsExportButtons = ({ filters }) => {
  return (
    <div className="export-buttons">
      <button className="export-btn pdf" onClick={() => handleExport('pdf', filters)}>
        📄 Export PDF
      </button>
      <button className="export-btn excel" onClick={() => handleExport('excel', filters)}>
        📊 Export Excel
      </button>
    </div>
  );
};

export default MovementsExportButtons;
