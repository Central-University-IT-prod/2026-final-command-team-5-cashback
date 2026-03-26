import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  children: React.ReactNode;
  role: 'client' | 'admin';
}

export function ProtectedRoute({ children, role }: Props) {
  const { isAuthenticated, role: userRole } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />;
  }
  if (userRole !== role) {
    return <Navigate to={userRole === 'admin' ? '/admin' : '/client'} replace />;
  }

  return <>{children}</>;
}
