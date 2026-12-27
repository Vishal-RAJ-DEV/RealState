const details = ['bhk', 'furnished', 'plotType', 'sharingType', 'genderPreference'];
const sortNames = new Map([
  ['price-low', 'price_asc'], ['price-high', 'price_desc'],
  ['oldest', 'oldest'], ['newest', 'newest'],
]);

export function searchQuery(params: URLSearchParams) {
  const query = new URLSearchParams();
  const intent = params.get('type') || 'Buy';
  query.set('listingFor', intent === 'Buy' ? 'SALE' : 'RENT');
  const type = intent === 'PG' ? 'PG_ROOM' : params.get('propertyType');
  if (type) query.set('type', type);
  for (const key of ['search', 'city', 'locality', 'minPrice', 'maxPrice', 'page', ...details]) {
    const value = params.get(key)?.trim();
    if (value) query.set(key, value);
  }
  const sort = params.get('sort');
  if (sort) query.set('sort', sortNames.get(sort) ?? sort);
  return query.toString();
}

export function changeSearch(current: URLSearchParams, field: string, value: string) {
  const next = new URLSearchParams(current);
  if (field !== 'page') next.delete('page');
  if (field === 'type' || field === 'propertyType') {
    for (const key of details) next.delete(key);
    if (field === 'type') next.delete('propertyType');
  }
  if (value) next.set(field, value);
  else next.delete(field);
  return next;
}
