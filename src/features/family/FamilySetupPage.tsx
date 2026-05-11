import { useNavigate } from "react-router-dom";
import { CreateWorkspacePanel } from "@/features/family/CreateWorkspacePanel";

export function FamilySetupPage() {
  const nav = useNavigate();
  return (
    <div className="p-4 safe-pt safe-pb">
      <CreateWorkspacePanel variant="page" onCreated={() => nav("/", { replace: true })} />
    </div>
  );
}
