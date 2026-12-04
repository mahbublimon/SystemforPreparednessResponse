import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { AdminUsersClient } from "@/components/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  if (session.userType !== "ADMIN") {
    redirect("/");
  }

  const users = await prisma.user.findMany({
    orderBy: [{ userType: "asc" }, { username: "asc" }],
    select: {
      id: true,
      userType: true,
      username: true,
      firstName: true,
      lastName: true,
      email: true,
      gender: true,
    },
  });

  return (
    <AppShell user={session}>
      <AdminUsersClient
        initialUsers={users}
        currentUsername={session.username}
      />
    </AppShell>
  );
}
