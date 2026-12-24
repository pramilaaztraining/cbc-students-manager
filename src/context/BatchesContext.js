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
  useMemo,
  useState,
} from 'react';
import { isActiveBatchRecord } from '../utils/courseBatchUtils';

const BatchesContext = createContext({
  batches: [],
  activeBatches: [],
  openActiveBatches: [],
  loadingBatches: true,
  batchesError: '',
  refreshBatches: async () => [],
});

async function readJsonSafe(res) {
  if (!res) return {};
  if (typeof res.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res;
}

export function BatchesProvider({ apiFetch, children }) {
  const [batches, setBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [batchesError, setBatchesError] = useState('');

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

  useEffect(() => {
    refreshBatches();
  }, [refreshBatches]);

  const activeBatches = useMemo(
    () => batches.filter((b) => isActiveBatchRecord(b)),
    [batches]
  );

  const openActiveBatches = useMemo(
    () => activeBatches.filter((b) => !Boolean(b?.is_closed)),
    [activeBatches]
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

export function useBatches() {
  return useContext(BatchesContext);
}