/**
 * ============================================================================
 * @file src/screens/AdminBatches/AdminBatchesScreen.js
 * @description Admin-only Batch Management Screen backed by PostgreSQL
 *              `public.batches`. Filters out duplicate/hyphenated legacy batch
 *              entries so only canonical batches are displayed, allows admins to
 *              toggle `is_active` and `is_closed`, and inserts the next batch
 *              into the `batches` table while refreshing `BatchesContext`.
 * ============================================================================
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useBatches } from '../../context/BatchesContext';
import './AdminBatchesScreen.css';

/**
 * Safely parses JSON from a Fetch-like response or already-parsed object.
 *
 * @param {any} res
 * @returns {Promise<object>}
 */
async function safeReadJson(res) {
  if (!res) return {};
  if (typeof res.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res;
}

/**
 * Extracts the numeric batch index from a batch code or name (e.g. "BATCH 3" -> 3).
 * Returns 0 if no positive integer is found.
 *
 * @param {object} batch
 * @returns {number}
 */
function extractBatchNumber(batch) {
  const source = `${batch?.batch_code || ''} ${batch?.batch_name || ''}`;
  const match = source.match(/\b(\d+)\b/);
  return match ? Number(match[1]) : 0;
}

/**
 * Keeps only canonical batches and deduplicates by batch number so legacy
 * hyphenated rows (such as `BATCH-1`) do not clutter the list.
 *
 * @param {Array<object>} rawBatches
 * @returns {Array<object>}
 */
function sanitizeCanonicalBatches(rawBatches) {
  if (!Array.isArray(rawBatches)) return [];

  const byNumber = new Map();

  for (const item of rawBatches) {
    if (!item) continue;
    const code = String(item.batch_code || '').trim();
    const name = String(item.batch_name || '').trim();
    const num = extractBatchNumber(item);

    // Ignore malformed entries with no batch number
    if (num <= 0) continue;

    // Prefer canonical non-hyphenated code (e.g., "BATCH 1" over "BATCH-1")
    const isHyphenatedCode = /^BATCH-\d+$/i.test(code);
    const existing = byNumber.get(num);

    if (!existing) {
      byNumber.set(num, {
        ...item,
        batch_code: code || `BATCH ${num}`,
        batch_name: name || `Batch ${num}`,
      });
    } else {
      const existingIsHyphenated = /^BATCH-\d+$/i.test(
        String(existing.batch_code || '').trim()
      );
      if (existingIsHyphenated && !isHyphenatedCode) {
        byNumber.set(num, {
          ...item,
          batch_code: code || `BATCH ${num}`,
          batch_name: name || `Batch ${num}`,
        });
      }
    }
  }

  return Array.from(byNumber.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, batch]) => batch);
}

/**
 * Renders the admin-only batch administration table and controls.
 *
 * @param {{
 *   currentUser?: { role?: string },
 *   authorizedApiFetch: (url: string, init?: RequestInit) => Promise<any>
 * }} props
 */
export default function AdminBatchesScreen({ currentUser, authorizedApiFetch }) {
  const { refreshBatches } = useBatches();

  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);

  const userRole = String(currentUser?.role || '').toLowerCase();

  // Loads all batches from PostgreSQL and keeps only canonical unique batches
  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authorizedApiFetch('/api/admin/batches');
      const data = await safeReadJson(res);
      if (res?.ok === false) {
        throw new Error(data?.error || 'Failed to load batches from database.');
      }
      const rawList = Array.isArray(data?.batches)
        ? data.batches
        : Array.isArray(data)
          ? data
          : [];
      setBatches(sanitizeCanonicalBatches(rawList));
    } catch (err) {
      setError(err?.message || 'Failed to load batches from database.');
    } finally {
      setLoading(false);
    }
  }, [authorizedApiFetch]);

  // Only query admin endpoints when signed in as an admin
  useEffect(() => {
    if (userRole === 'admin') {
      loadBatches();
    }
  }, [userRole, loadBatches]);

  // Compute the next batch number based on existing canonical batches
  const nextBatchNumber = useMemo(() => {
    const maxNum = batches.reduce(
      (max, b) => Math.max(max, extractBatchNumber(b)),
      0
    );
    return maxNum + 1;
  }, [batches]);

  if (userRole !== 'admin') {
    return (
      <div className="admin-batches-denied">
        <h2>Access Denied</h2>
        <p>
          This screen is restricted to <strong>Admin</strong> users only.
        </p>
      </div>
    );
  }

  /**
   * Persists a boolean toggle (`is_active` or `is_closed`) in PostgreSQL and
   * updates `BatchesContext` so all other screens reflect the change.
   *
   * @param {number} batchId
   * @param {{ is_active?: boolean, is_closed?: boolean }} updates
   * @param {string} label
   */
  const handleToggle = async (batchId, updates, label) => {
    setError('');
    setNotice('');
    try {
      const res = await authorizedApiFetch(`/api/admin/batches/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await safeReadJson(res);
      if (res?.ok === false) {
        throw new Error(data?.error || 'Unable to update batch.');
      }
      if (data?.batch) {
        setBatches((prev) =>
          sanitizeCanonicalBatches(
            prev.map((b) =>
              Number(b.id) === Number(batchId) ? data.batch : b
            )
          )
        );
        await refreshBatches();
        setNotice(`Updated ${label} successfully.`);
      }
    } catch (err) {
      setError(err?.message || 'Unable to update batch.');
    }
  };

  /**
   * Inserts the next sequential batch (e.g., `Batch 6` / `BATCH 6`) into the
   * `batches` database table and refreshes `BatchesContext`.
   */
  const handleAddNextBatch = async () => {
    setAdding(true);
    setError('');
    setNotice('');

    const nextCode = `BATCH ${nextBatchNumber}`;
    const nextName = `Batch ${nextBatchNumber}`;

    try {
      const res = await authorizedApiFetch('/api/admin/batches/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batch_code: nextCode,
          batch_name: nextName,
          is_active: true,
          is_closed: false,
        }),
      });
      const data = await safeReadJson(res);
      if (res?.ok === false) {
        throw new Error(data?.error || 'Unable to add next batch to database.');
      }

      const createdBatch = data?.batch || {
        id: data?.id || Date.now(),
        batch_code: nextCode,
        batch_name: nextName,
        is_active: true,
        is_closed: false,
      };

      setBatches((prev) => sanitizeCanonicalBatches([...prev, createdBatch]));
      await refreshBatches();
      setNotice(
        `Inserted ${createdBatch.batch_name} (${createdBatch.batch_code}) into batches table.`
      );
    } catch (err) {
      setError(err?.message || 'Unable to add next batch to database.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <section className="admin-batches-page">
      <div className="admin-batches-header">
        <div>
          <h2>Batch Management (Admin Only)</h2>
          <p>
            Showing active/canonical batches from the database. Add the next
            batch to insert directly into <strong>batches</strong>.
          </p>
        </div>
        <button
          type="button"
          className="admin-batches-add-btn"
          onClick={handleAddNextBatch}
          disabled={adding}
        >
          {adding
            ? 'Inserting...'
            : `+ Add Next Batch (Batch ${nextBatchNumber})`}
        </button>
      </div>

      {notice && <div className="admin-batches-notice">{notice}</div>}
      {error && <div className="admin-batches-error">{error}</div>}

      {loading ? (
        <p className="admin-batches-loading">Loading batches from database...</p>
      ) : batches.length === 0 ? (
        <p className="admin-batches-empty">
          No batches found in database. Click{' '}
          <strong>+ Add Next Batch</strong> to insert one.
        </p>
      ) : (
        <div className="admin-batches-table-wrap">
          <table className="admin-batches-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Batch Name</th>
                <th>Status</th>
                <th>Active</th>
                <th>Mark as Closed</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className={!b.is_active ? 'is-inactive' : ''}>
                  <td>{b.batch_code}</td>
                  <td>
                    <strong>{b.batch_name}</strong>
                  </td>
                  <td>
                    <span
                      className={`batch-pill ${
                        b.is_closed ? 'is-closed' : 'is-open'
                      }`}
                    >
                      {b.is_closed ? 'Closed' : 'Open'}
                    </span>
                  </td>
                  <td>
                    <label className="batch-check">
                      <input
                        type="checkbox"
                        checked={Boolean(b.is_active)}
                        onChange={(e) =>
                          handleToggle(
                            b.id,
                            { is_active: e.target.checked },
                            b.batch_name
                          )
                        }
                      />
                      <span>{b.is_active ? 'Active' : 'Inactive'}</span>
                    </label>
                  </td>
                  <td>
                    <label className="batch-check">
                      <input
                        type="checkbox"
                        checked={Boolean(b.is_closed)}
                        onChange={(e) =>
                          handleToggle(
                            b.id,
                            { is_closed: e.target.checked },
                            b.batch_name
                          )
                        }
                      />
                      <span>{b.is_closed ? 'Closed' : 'Open'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}