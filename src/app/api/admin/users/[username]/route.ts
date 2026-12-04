import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { username } = await context.params;
  const decodedUsername = decodeURIComponent(username);
  const body = await req.json();

  const updateData: {
    userType?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    gender?: string;
    passwordHash?: string;
  } = {};

  if (body.userType !== undefined) {
    updateData.userType =
      String(body.userType).toUpperCase() === "ADMIN" ? "ADMIN" : "USER";
  }
  if (body.firstName !== undefined) updateData.firstName = String(body.firstName).trim();
  if (body.lastName !== undefined) updateData.lastName = String(body.lastName).trim();
  if (body.email !== undefined) updateData.email = String(body.email).trim();
  if (body.gender !== undefined) updateData.gender = String(body.gender).trim();
  if (body.password && String(body.password).length >= 4) {
    updateData.passwordHash = await bcrypt.hash(String(body.password), 10);
  }

  const user = await prisma.user.update({
    where: { username: decodedUsername },
    data: updateData,
    select: {
      id: true,
      userType: true,
      username: true,
      firstName: true,
      lastName: true,
      email: true,
      gender: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ user });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { username } = await context.params;
  const decodedUsername = decodeURIComponent(username);

  if (decodedUsername === session.username) {
    return NextResponse.json(
      { error: "You cannot delete your own active admin account." },
      { status: 400 }
    );
  }

  await prisma.user.delete({ where: { username: decodedUsername } });
  return NextResponse.json({ ok: true });
}
