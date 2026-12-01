import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children, fallback = null }) {
  const { user, hasRole } = useAuth();

  if (!user) {
    return fallback;
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#b91c1c' }}>
        <h3>Access Denied</h3>
        <p>
          Your current role (<strong>{user.role}</strong>) does not have permission to view this
          screen.
        </p>
      </div>
    );
  }

  return children;
}