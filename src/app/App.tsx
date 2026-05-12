import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/app/AppShell";
import { FamilySetupGate } from "@/app/FamilySetupGate";
import { RequireAuth } from "@/app/RequireAuth";
import { ActivityPage } from "@/features/activity/ActivityPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { ConfigRequired } from "@/features/config/ConfigRequired";
import { FamilySetupPage } from "@/features/family/FamilySetupPage";
import { InviteAcceptPage } from "@/features/invites/InviteAcceptPage";
import { InvitesPage } from "@/features/invites/InvitesPage";
import { SearchPage } from "@/features/search/SearchPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { BranchesPage } from "@/features/branches/BranchesPage";
import { FamilyTreePage } from "@/features/tree/FamilyTreePage";
import { WorkspaceAdminPage } from "@/features/admin/WorkspaceAdminPage";
import { RequireFamilyOwner } from "@/app/RequireFamilyOwner";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { useUiStore } from "@/stores/uiStore";

export function App() {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  if (!isSupabaseConfigured) {
    return <ConfigRequired />;
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/invite/:token" element={<InviteAcceptPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route
            path="/family/setup"
            element={
              <FamilySetupGate>
                <FamilySetupPage />
              </FamilySetupGate>
            }
          />
          <Route index element={<FamilyTreePage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="invites" element={<InvitesPage />} />
          <Route path="lines" element={<BranchesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="admin"
            element={
              <RequireFamilyOwner>
                <WorkspaceAdminPage />
              </RequireFamilyOwner>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
