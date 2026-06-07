export const buildQuery = (filters) => {
  const params = new URLSearchParams();
  if (filters.produit_id) params.set('produit_id', filters.produit_id);
  if (filters.type) params.set('type', filters.type);
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  if (filters.page) params.set('page', filters.page);
  if (filters.limit) params.set('limit', filters.limit);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};
