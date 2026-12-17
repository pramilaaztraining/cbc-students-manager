/**
 * ============================================================================
 * @file src/context/BatchesContext.js
 * @description Shared React Context that loads batch records from `/api/batches`
 *              (backed by PostgreSQL `public.batches`) and exposes live lists
 *              (`batches`, `activeBatches`, `openActiveBatches`) along with a
 *              `refreshBatches()` trigger so all screens stay synchronized.
 * ============================================================================
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

// Default context shape used outside or prior to provider mounting
const BatchesContext = createContext({
  batches: [],
  activeBatches: [],
  openActiveBatches: [],
  loadingBatches: true,
  batchesError: '',
  refreshBatches: async () => [],
});

/**
 * Normalizes JSON parsing across standard `fetch` `Response` objects,
 * custom fetch wrappers, or pre-parsed data objects.
 *
 * @param {any} res
 * @returns {Promise<any>}
 */
async function readJsonSafe(res) {
  if (!res) return {};
  if (typeof res.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res;
}

/**
 * Provides live PostgreSQL batch state and a manual `refreshBatches()` hook
 * to all descendant screens, dropdowns, and filter bars.
 *
 * @param {{ apiFetch?: (url: string, init?: RequestInit) => Promise<any>, children: React.ReactNode }} props
 */
export function BatchesProvider({ apiFetch, children }) {
  const [batches, setBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [batchesError, setBatchesError] = useState('');

  // Fetches the latest batch rows from PostgreSQL, bypassing browser/HTTP cache
  const refreshBatches = useCallback(async () => {
    setLoadingBatches(true);
    setBatchesError('');
    try {
      const fetcher =
        typeof apiFetch === 'function'
          ? apiFetch
          : (url, opts) => fetch(url, opts);

      const res = await fetcher('/api/batches', { cache: 'no-store' });
      const data = await readJsonSafe(res);

      if (res?.ok === false) {
        throw new Error(data?.error || 'Failed to fetch batches from database.');
      }

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.batches)
          ? data.batches
          : [];

      setBatches(list);
      return list;
    } catch (err) {
      setBatchesError(err?.message || 'Failed to fetch batches from database.');
      return [];
    } finally {
      setLoadingBatches(false);
    }
  }, [apiFetch]);

  // Load initial batches when the provider mounts
  useEffect(() => {
    refreshBatches();
  }, [refreshBatches]);

  // Active batches: visible across screens and filters
  const activeBatches = batches.filter((b) => Boolean(b.is_active));

  // Open + active batches: eligible for new student admissions
  const openActiveBatches = batches.filter(
    (b) => Boolean(b.is_active) && !Boolean(b.is_closed)
  );

  return (
    <BatchesContext.Provider
      value={{
        batches,
        activeBatches,
        openActiveBatches,
        loadingBatches,
        batchesError,
        refreshBatches,
      }}
    >
      {children}
    </BatchesContext.Provider>
  );
}

/**
 * Hook for screens and components to subscribe to live batch data and
 * trigger a refresh after admin batch changes.
 *
 * @returns {{
 *   batches: Array<object>,
 *   activeBatches: Array<object>,
 *   openActiveBatches: Array<object>,
 *   loadingBatches: boolean,
 *   batchesError: string,
 *   refreshBatches: () => Promise<Array<object>>
 * }}
 */
export function useBatches() {
  return useContext(BatchesContext);
}