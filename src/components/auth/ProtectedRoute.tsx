import React, { useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { reportSecurityThreat } from '../../services/securityService';
import { SkeletonBox } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { Button } from '../ui/Button';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireModerator?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAdmin = false,
  requireModerator = false,
}) => {
  const { user, profile, isAdmin, canModerate, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isPrivilegedRoute = requireAdmin || requireModerator;

  const unauthorizedLoggedIn = Boolean(
    !loading &&
      user &&
      !profile?.is_banned &&
      ((requireAdmin && !isAdmin) || (requireModerator && !canModerate))
  );

  // Silently log any unauthorized admin probe to Cyber Defense Center and return user back
  useEffect(() => {
    if (unauthorizedLoggedIn) {
      reportSecurityThreat({
        eventType: 'unauthorized_admin_access',
        severity: 'high',
        targetPath: location.pathname,
        attemptedEmail: user?.email ?? undefined,
        payloadSample: `Stealth-blocked access attempt by role: ${profile?.role ?? 'user'}`,
        actionTaken: 'blocked',
      });
      if (window.history.length > 2) {
        navigate(-1);
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [unauthorizedLoggedIn, location.pathname, user?.email, profile?.role, navigate]);

  if (loading) {
    return (
      <div className="container-market py-16">
        <div className="mx-auto max-w-2xl space-y-4">
          <SkeletonBox className="h-10 w-1/3" />
          <SkeletonBox className="h-64 w-full" />
        </div>
      </div>
    );
  }

  // Guests probing /admin are silently redirected to homepage (stealth protection)
  if (!user) {
    if (isPrivilegedRoute) {
      return <Navigate to="/" replace />;
    }
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (profile?.is_banned) {
    return (
      <div className="container-market py-16">
        <EmptyState
          icon={<ShieldAlert className="h-8 w-8 text-red-600" />}
          title="الحساب موقوف مؤقتاً"
          description="تم تقييد صلاحية هذا الحساب من قبل إدارة سوق سقطرى. يرجى التواصل مع الدعم الفني لمزيد من المعلومات."
          action={
            <Link to="/">
              <Button variant="primary">العودة للرئيسية</Button>
            </Link>
          }
        />
      </div>
    );
  }

  // Stealth block: never expose admin denial message to non-admin users
  if ((requireAdmin && !isAdmin) || (requireModerator && !canModerate)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
