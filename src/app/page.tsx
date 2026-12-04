import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    user,
    historicalDisasters,
    monitoredRegions,
    activeWarnings,
    availableResources,
    forumPosts,
    regions,
  ] = await Promise.all([
    getSessionUser(),
    prisma.allDisaster.count(),
    prisma.region.count(),
    prisma.earlyWarning.count(),
    prisma.resource.count({ where: { status: "Available" } }),
    prisma.forumPost.count(),
    prisma.region.findMany({
      select: { regionId: true, name: true, vulnerability: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell user={user}>
      <DashboardClient
        stats={{
          historicalDisasters,
          monitoredRegions,
          activeWarnings,
          availableResources,
          forumPosts,
        }}
        regions={regions}
      />
    </AppShell>
  );
}
