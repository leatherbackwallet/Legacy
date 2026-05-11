import { EmptyState } from "@/components/ui/EmptyState";

export function ConfigRequired() {
  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Configure Supabase</h1>
      <EmptyState
        title="Environment variables missing"
        description="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to a .env file. See docs/CONNECT_SUPABASE.md for full setup."
      />
    </div>
  );
}
