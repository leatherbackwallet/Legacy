import { Navigate } from "react-router-dom";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { Skeleton } from "@/components/ui/Skeleton";

export function FamilySetupGate({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  if (authLoading || ws.isLoading) {
    return (
      <div className="p-4">
        <Skeleton className="h-8 w-48" />
      </div>
    );
  }
  if (ws.data) {
    return <Navigate to="/" replace />;
  }
  return children;
}
