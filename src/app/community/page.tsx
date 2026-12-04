import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { CommunityClient } from "@/components/CommunityClient";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const [user, posts] = await Promise.all([
    getSessionUser(),
    prisma.forumPost.findMany({
      orderBy: { postDate: "desc" },
      include: {
        author: {
          select: { firstName: true, lastName: true, userType: true },
        },
      },
    }),
  ]);

  return (
    <AppShell user={user}>
      <CommunityClient
        initialPosts={posts.map((p) => ({
          ...p,
          postDate: p.postDate.toISOString(),
        }))}
        currentUsername={user?.username ?? null}
        isAdmin={user?.userType === "ADMIN"}
      />
    </AppShell>
  );
}
