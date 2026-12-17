/**
 * ============================================================================
 * @file src/components/ProtectedRoute.jsx
 * @description Role-based route guard for Christ Bible College (CBC).
 *              Renders `fallback` when unauthenticated, an access-denied notice
 *              when the user's role is not permitted, or `children` when authorized.
 *              Strictly uses external CSS (`ProtectedRoute.css`) with zero inline CSS.
 * ============================================================================
 */

import React from 'react';
import { useAuth } from '../context/AuthContext';
import './ProtectedRoute.css';

export default function ProtectedRoute({
  allowedRoles,
  children,
  fallback = null,
}) {
  const { user, hasRole } = useAuth();

  // Render fallback (such as Login) when no user session is active
  if (!user) {
    return fallback;
  }

  // Normalize allowed roles and check via `hasRole` or direct lowercase role comparison
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());
    const currentRole = String(user?.role || '').toLowerCase();
    const isPermitted =
      (typeof hasRole === 'function' && hasRole(...allowedRoles)) ||
      normalizedAllowed.includes(currentRole);

    if (!isPermitted) {
      return (
        <div className="protected-route-denied" role="alert">
          <h3 className="protected-route-denied-title">Access Denied</h3>
          <p className="protected-route-denied-text">
            Your current role (<strong>{user.role}</strong>) does not have
            permission to view this screen.
          </p>
        </div>
      );
    }
  }

  return children;
}