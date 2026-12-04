import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { MapClient } from "@/components/MapClient";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const user = await getSessionUser();
  return (
    <AppShell user={user}>
      <MapClient />
    </AppShell>
  );
}
