/**
 * Places vs Issues for the area panel / mobile chip.
 * Places = facilities & assets (schools, trees, toilets, health, …).
 * Issues = audits & problem surveys (street audit, waste segregation, …).
 * Trees/Climate stay Places. Public Infrastructure is NOT auto-Place (Street Audit lives there).
 */

const PLACE_TYPES = new Set([
  'Trees', 'Toilets', 'Health', 'Schools', 'School', 'Facility',
]);

/** Categories that are place-leaning when the subtype is not an audit/survey. */
const PLACE_CATEGORIES = new Set([
  'Climate', 'Education', 'Health', 'Health & Wellness', 'Sanitation',
]);

const PLACE_TYPE_RE =
  /school|phc|hospital|clinic|toilet|park|library|college|anganwadi|^trees?$/i;

/** Explicit issue / audit subtypes (checked before place allowlists). */
const ISSUE_TYPE_RE =
  /audit|segregat|waste|water\s*quality|street\s*lights?|pothole|^multi$/i;

/**
 * @param {string} category dataset category (e.g. Education, Waste)
 * @param {string} type subcategory / filterCategory / bounds count key
 */
export function isPlaceBucket(category, type) {
  const t = String(type || '');
  if (ISSUE_TYPE_RE.test(t)) return false;
  if (PLACE_TYPES.has(type) || PLACE_TYPES.has(t)) return true;
  if (PLACE_TYPE_RE.test(t)) return true;
  if (PLACE_CATEGORIES.has(category)) return true;
  // Water assets (taps/aerators) are places; water-quality surveys already caught above.
  if (category === 'Water') {
    return /efficient|zone|tap|aerator|supply|tank|bore|pipeline|connection|^water$/i.test(t);
  }
  return false;
}

/** Map bounds count key (subcategory) → dataset category via facets "Category::Subcategory". */
export function categoryFromFacets(facets, typeKey) {
  if (!facets || !typeKey) return null;
  for (const key of Object.keys(facets)) {
    const idx = key.indexOf('::');
    if (idx === -1) continue;
    if (key.slice(idx + 2) === typeKey) return key.slice(0, idx);
  }
  return null;
}

/**
 * Whether a place/issue row should appear given Map layers selections.
 * Empty `datasetFilters` = Show all (no layer restriction).
 * Keys are "<category>::<subcategory>" or "<category>::*".
 */
export function matchesDatasetFilters(category, subcategory, datasetFilters = []) {
  if (!datasetFilters || datasetFilters.length === 0) return true;
  const cat = String(category || '');
  const sub = String(subcategory || '');
  return datasetFilters.some((key) => {
    const idx = String(key).indexOf('::');
    if (idx === -1) return false;
    const fCat = key.slice(0, idx);
    const fSub = key.slice(idx + 2);
    if (fCat !== cat) return false;
    return fSub === '*' || fSub === sub;
  });
}
