import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ResourcesClient } from "@/components/ResourcesClient";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const [user, resources] = await Promise.all([
    getSessionUser(),
    prisma.resource.findMany({ orderBy: { resourceId: "asc" } }),
  ]);

  return (
    <AppShell user={user}>
      <ResourcesClient
        initialResources={resources}
        isAdmin={user?.userType === "ADMIN"}
      />
    </AppShell>
  );
}
