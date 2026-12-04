import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionUser, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { username: session.username },
    select: {
      id: true,
      username: true,
      userType: true,
      firstName: true,
      lastName: true,
      email: true,
      gender: true,
      createdAt: true,
    },
  });

  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const firstName = String(body.firstName ?? session.firstName).trim();
  const lastName = String(body.lastName ?? session.lastName).trim();
  const email = String(body.email ?? session.email).trim();
  const gender = body.gender ? String(body.gender).trim() : undefined;
  const newPassword = body.password ? String(body.password) : undefined;

  const updateData: {
    firstName: string;
    lastName: string;
    email: string;
    gender?: string;
    passwordHash?: string;
  } = { firstName, lastName, email };

  if (gender) updateData.gender = gender;
  if (newPassword && newPassword.length >= 4) {
    updateData.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  const updated = await prisma.user.update({
    where: { username: session.username },
    data: updateData,
    select: {
      id: true,
      username: true,
      userType: true,
      firstName: true,
      lastName: true,
      email: true,
      gender: true,
    },
  });

  const sessionUser = {
    id: updated.id,
    username: updated.username,
    userType: (updated.userType === "ADMIN" ? "ADMIN" : "USER") as "ADMIN" | "USER",
    firstName: updated.firstName,
    lastName: updated.lastName,
    email: updated.email,
  };
  const token = await signSessionToken(sessionUser);
  const res = NextResponse.json({ user: updated });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
