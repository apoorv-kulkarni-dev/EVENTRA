import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

/**
 * ProtectedRoute: Guarantees role-based authentication for protected routes.
 * Blocks unauthenticated users and non-matching roles (e.g. students on /owner/dashboard).
 */
const ProtectedRoute = ({ children, requiredRole = 'owner' }) => {
  const { isOwnerAuthenticated, isUserAuthenticated, ownerUser, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        minHeight: '80vh',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#9aa2c2',
        gap: '0.75rem'
      }}>
        <div style={{
          width: '24px',
          height: '24px',
          borderRadius: '50%',
          border: '3px solid rgba(109,74,255,0.3)',
          borderTopColor: '#6d4aff',
          animation: 'spin 0.8s linear infinite'
        }} />
        <span>Verifying {requiredRole} access...</span>
      </div>
    );
  }

  if (requiredRole === 'owner') {
    if (!isOwnerAuthenticated || ownerUser?.role !== 'owner') {
      // If a student is logged in, redirect them back to the student home page
      if (isUserAuthenticated) {
        return <Navigate to="/" replace />;
      }
      // Otherwise redirect unauthenticated visitor to owner login
      return <Navigate to="/owner/login" state={{ from: location }} replace />;
    }
  } else if (requiredRole === 'user') {
    if (!isUserAuthenticated || user?.role !== 'user') {
      return <Navigate to="/" state={{ from: location }} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
