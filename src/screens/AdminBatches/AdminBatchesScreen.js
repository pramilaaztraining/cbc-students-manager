/**
 * ============================================================================
 * @file src/screens/AdminBatches/AdminBatchesScreen.js
 * @description Admin-only Batch Management Screen backed by PostgreSQL
 *              `public.batches`. Allows admins to activate/deactivate batches,
 *              mark any batch as Closed via checkbox, and dynamically add
 *              future batches beyond Batch 20.
 * ============================================================================
 */

import React, { useEffect, useState, useCallback } from 'react';
import './AdminBatchesScreen.css';

// Safely parses JSON responses from Fetch-like wrappers or plain objects
async function safeReadJson(res) {
  if (!res) return {};
  if (typeof res.json === 'function') {
    return await res.json().catch(() => ({}));
  }
  return res;
}

export default function AdminBatchesScreen({ currentUser, authorizedApiFetch }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);

  const userRole = String(currentUser?.role || '').toLowerCase();

  // Fetch all batches from PostgreSQL
  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authorizedApiFetch('/api/admin/batches');
      const data = await safeReadJson(res);
      if (res?.ok === false) {
        throw new Error(data?.error || 'Failed to load batches from database.');
      }
      setBatches(Array.isArray(data?.batches) ? data.batches : []);
    } catch (err) {
      setError(err?.message || 'Failed to load batches from database.');
    } finally {
      setLoading(false);
    }
  }, [authorizedApiFetch]);

  useEffect(() => {
    if (userRole === 'admin') {
      loadBatches();
    }
  }, [userRole, loadBatches]);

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

  // Toggle active visibility or closed status for a single batch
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
          prev.map((b) => (Number(b.id) === Number(batchId) ? data.batch : b))
        );
        setNotice(`Updated ${label} successfully.`);
      }
    } catch (err) {
      setError(err?.message || 'Unable to update batch.');
    }
  };

  // Create the next sequential batch in PostgreSQL
  const handleAddNextBatch = async () => {
    setAdding(true);
    setError('');
    setNotice('');
    try {
      const res = await authorizedApiFetch('/api/admin/batches/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await safeReadJson(res);
      if (res?.ok === false) {
        throw new Error(data?.error || 'Unable to add next batch.');
      }
      if (data?.batch) {
        setBatches((prev) => [...prev, data.batch]);
        setNotice(
          `Added ${data.batch.batch_name} (${data.batch.batch_code}) as Open.`
        );
      }
    } catch (err) {
      setError(err?.message || 'Unable to add next batch.');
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
            Manage active visibility and mark completed batches as{' '}
            <strong>Closed</strong>.
          </p>
        </div>
        <button
          type="button"
          className="admin-batches-add-btn"
          onClick={handleAddNextBatch}
          disabled={adding}
        >
          {adding ? 'Adding...' : '+ Add Next Batch'}
        </button>
      </div>

      {notice && <div className="admin-batches-notice">{notice}</div>}
      {error && <div className="admin-batches-error">{error}</div>}

      {loading ? (
        <p className="admin-batches-loading">Loading batches from database...</p>
      ) : batches.length === 0 ? (
        <p className="admin-batches-empty">
          No batches found. Click <strong>+ Add Next Batch</strong> to create one.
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