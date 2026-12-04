import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { Radio } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ChannelsPage() {
  const [user, channels] = await Promise.all([
    getSessionUser(),
    prisma.communicationChannel.findMany({
      orderBy: { channelId: "asc" },
      include: { region: { select: { name: true, vulnerability: true } } },
    }),
  ]);

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Emergency Communication Channels
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Regional broadcast networks, emergency radio stations, SMS alert gateways, and volunteer coordination channels.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {channels.map((ch) => (
            <div
              key={ch.channelId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2 py-0.5 text-xs font-mono font-semibold">
                  <Radio className="h-3.5 w-3.5" />
                  {ch.channelId}
                </span>
                {ch.region && (
                  <span className="text-xs text-slate-500">
                    {ch.region.name}
                  </span>
                )}
              </div>
              <h2 className="text-base font-semibold">{ch.name}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {ch.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
