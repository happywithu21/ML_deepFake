import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authContextStore';
import { useToast } from '../../context/toastContext';

interface AuthProtectedLinkProps {
  to: string;
  className?: string;
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

/**
 * Navigation button/link that strictly blocks unauthenticated access to /dashboard routes.
 * If signed out, opens SignInModal and redirects to `to` only after user authenticates.
 */
export const AuthProtectedLink: React.FC<AuthProtectedLinkProps> = ({
  to,
  className = '',
  title,
  onClick,
  children
}) => {
  const { user, openSignIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onClick?.();
    if (user) {
      navigate(to);
    } else {
      showToast('Please sign in first to access the Dashboard.', 'info');
      openSignIn(to, 'Sign in with Google or Email to unlock the Dashboard portal.');
    }
  };

  return (
    <a href={to} onClick={handleClick} className={className} title={title}>
      {children}
    </a>
  );
};
