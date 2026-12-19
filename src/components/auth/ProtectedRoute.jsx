import React, { useEffect } from 'react';
import { hasAuthenticatedSession } from '../../services/tokenStorage';

/**
 * ProtectedRoute Guard Component
 * Gates protected views/actions behind a live authenticated user + active/refreshable JWT session
 * (or explicit local-development mock session when VITE_ENABLE_MOCK_AUTH=true).
 */
export function ProtectedRoute({
  user,
  onUnauthenticated,
  redirectNotice = 'Please log in to access your private library.',
  children,
}) {
  const hasValidSession = hasAuthenticatedSession(user);

  useEffect(() => {
    if (!hasValidSession) {
      onUnauthenticated?.(redirectNotice);
    }
  }, [hasValidSession, onUnauthenticated, redirectNotice]);

  if (!hasValidSession) {
    return null;
  }

  return children;
}
