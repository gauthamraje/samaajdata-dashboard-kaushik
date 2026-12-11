/**
 * "Data Health" map filter — the single place that names it.
 *
 * Everything that is a name, label, colour or wire-format key for this filter lives here, so renaming the
 * button (or the query param / API field) never touches App.js or the component. See spec 0001 §7.1.
 * Internal identifiers keep the working name "verification"; only `label`/`title`/`countLabel` are shown to users.
 *
 * The backend contract (spec 0001 §5.2):
 *   - tile / cluster routes accept `?<queryParam>=v1,v2` (subset of the keys in `values`)
 *   - GET /api/tiles/filters returns `<apiField>: [{ name, count }, ...]`
 * If the backend has no `apiField` in /api/tiles/filters, the button is not rendered.
 */
export const VERIFICATION_FILTER = {
  id: 'verification',                          // stable internal key; never shown (React keys, data-attributes)
  label: 'Data Health',                        // button text
  title: 'Data health',                        // dropdown heading
  countLabel: (n) => `Data Health (${n})`,     // button text when n values are selected
  queryParam: 'health',                        // URL param sent to the tile backend
  apiField: 'health',                          // key read from the /api/tiles/filters response
  emptyText: (valueLabel) => `No ${valueLabel.toLowerCase()} datasets yet`,
  values: {                                    // key = wire value; order here = display order
    verified:      { label: 'Verified',        color: '#10b981' },
    part_verified: { label: 'Partly verified', color: '#f59e0b' },
    unverified:    { label: 'Unverified',      color: '#71717a' },
  },
};

const { queryParam } = VERIFICATION_FILTER;

/** The only place the selected values are serialised. */
export const verificationParam = (selected) => selected.join(',');

/** `&health=a,b`, or '' when nothing is selected (so unfiltered URLs are unchanged). */
export const verificationSuffix = (csv) => (csv ? `&${queryParam}=${encodeURIComponent(csv)}` : '');

/** Append the filter to a tile/cluster URL string. */
export const withVerificationParam = (url, selected) => `${url}${verificationSuffix(verificationParam(selected))}`;

/** Read the current selection back from a URL (used by the cluster handlers, which read the live tile source URL). */
export const readVerificationParam = (url) => url.searchParams.get(queryParam) || '';
