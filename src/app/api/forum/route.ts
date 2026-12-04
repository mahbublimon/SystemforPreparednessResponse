import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const posts = await prisma.forumPost.findMany({
    orderBy: { postDate: "desc" },
    include: {
      author: {
        select: { firstName: true, lastName: true, userType: true },
      },
    },
  });
  return NextResponse.json({ posts });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to publish a post." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const postTitle = String(body.postTitle ?? "").trim();
  const postContent = String(body.postContent ?? "").trim();

  if (!postTitle || !postContent) {
    return NextResponse.json(
      { error: "Post title and content are required." },
      { status: 400 }
    );
  }

  const created = await prisma.forumPost.create({
    data: {
      username: session.username,
      postTitle,
      postContent,
    },
    include: {
      author: {
        select: { firstName: true, lastName: true, userType: true },
      },
    },
  });

  return NextResponse.json({ post: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const postId = Number(req.nextUrl.searchParams.get("postId"));
  if (!postId) {
    return NextResponse.json({ error: "postId is required." }, { status: 400 });
  }

  const post = await prisma.forumPost.findUnique({ where: { postId } });
  if (!post) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  if (session.userType !== "ADMIN" && post.username !== session.username) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.forumPost.delete({ where: { postId } });
  return NextResponse.json({ ok: true });
}
