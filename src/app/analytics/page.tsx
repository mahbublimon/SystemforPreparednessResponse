import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { AnalyticsClient } from "@/components/AnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const user = await getSessionUser();
  return (
    <AppShell user={user}>
      <AnalyticsClient />
    </AppShell>
  );
}
