import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ProfileClient } from "@/components/ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { username: session.username },
    select: {
      username: true,
      userType: true,
      firstName: true,
      lastName: true,
      email: true,
      gender: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell user={session}>
      <ProfileClient user={user} />
    </AppShell>
  );
}
