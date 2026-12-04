import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { WarningsClient } from "@/components/WarningsClient";

export const dynamic = "force-dynamic";

export default async function WarningsPage() {
  const [user, regions, warnings, decisionActions] = await Promise.all([
    getSessionUser(),
    prisma.region.findMany({ orderBy: { name: "asc" } }),
    prisma.earlyWarning.findMany({
      orderBy: { timestamp: "desc" },
      include: { region: true, disaster: true },
    }),
    prisma.decisionSupportAction.findMany({
      orderBy: { time: "desc" },
      include: { region: true },
    }),
  ]);

  return (
    <AppShell user={user}>
      <WarningsClient
        regions={regions}
        initialWarnings={warnings.map((w) => ({
          ...w,
          timestamp: w.timestamp.toISOString(),
        }))}
        initialDecisionActions={decisionActions.map((d) => ({
          ...d,
          time: d.time.toISOString(),
        }))}
        isAdmin={user?.userType === "ADMIN"}
      />
    </AppShell>
  );
}
