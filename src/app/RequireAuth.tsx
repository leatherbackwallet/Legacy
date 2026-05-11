import { Navigate, Outlet } from "react-router-dom";
import { useAuthSession } from "@/hooks/useAuthSession";
import { Skeleton } from "@/components/ui/Skeleton";

export function RequireAuth() {
  const { user, loading } = useAuthSession();
  if (loading) {
    return (
      <div className="p-4">
        <Skeleton className="h-8 w-40" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
