import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single()
    : { data: null };

  const displayName = profile?.full_name || user?.email || "משתמש";

  return <AppShell displayName={displayName}>{children}</AppShell>;
}