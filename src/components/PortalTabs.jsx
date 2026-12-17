/**
 * ============================================================================
 * @file src/components/PortalTabs.jsx
 * @description Role-aware tabbed step bar that dynamically reveals an
 *              admin-only "Batches (Admin)" tab alongside standard workflow steps
 *              and provides live batch context synchronization.
 * ============================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import { BatchesProvider } from '../context/BatchesContext';
import AdminBatchesScreen from '../screens/AdminBatches/AdminBatchesScreen';
import './PortalTabs.css';

// Default workflow tabs visible across standard portal sessions
const BASE_TABS = [
  { id: 'overview', label: '1. Overview' },
  { id: 'registration', label: '2. Registration' },
  { id: 'records', label: '3. Records' },
];

// Admin-only tab appended only when `currentUser.role === 'admin'`
const ADMIN_BATCHES_TAB = {
  id: 'admin-batches',
  label: 'Batches (Admin)',
  adminOnly: true,
};

/**
 * Renders workflow step tabs and appends an admin-only tab when `currentUser.role === 'admin'`.
 *
 * @param {{
 *   currentUser?: { role?: string },
 *   authorizedApiFetch: (url: string, init?: RequestInit) => Promise<any>,
 *   renderStepContent?: (activeTab: string) => React.ReactNode,
 * }} props
 */
export default function PortalTabs({
  currentUser,
  authorizedApiFetch,
  renderStepContent,
}) {
  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';

  // Include the admin-only tab only for admin users
  const visibleTabs = useMemo(
    () => (isAdmin ? [...BASE_TABS, ADMIN_BATCHES_TAB] : BASE_TABS),
    [isAdmin]
  );

  const [activeTab, setActiveTab] = useState(BASE_TABS[0].id);

  // Fall back to the first visible tab if the active tab is no longer permitted
  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab(visibleTabs[0]?.id || 'overview');
    }
  }, [visibleTabs, activeTab]);

  return (
    <BatchesProvider apiFetch={authorizedApiFetch}>
      <div className="portal-tabs-shell">
        <div className="portal-tabs-bar" role="tablist" aria-label="Portal Steps">
          {visibleTabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`portal-tab-btn ${isSelected ? 'is-active' : ''} ${
                  tab.adminOnly ? 'is-admin-tab' : ''
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="portal-tab-panel" role="tabpanel">
          {activeTab === 'admin-batches' ? (
            <AdminBatchesScreen
              currentUser={currentUser}
              authorizedApiFetch={authorizedApiFetch}
            />
          ) : typeof renderStepContent === 'function' ? (
            renderStepContent(activeTab)
          ) : (
            <div className="portal-tab-placeholder">
              Active step: <strong>{activeTab}</strong>
            </div>
          )}
        </div>
      </div>
    </BatchesProvider>
  );
}