import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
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
      createdAt: true,
    },
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const username = String(body.username ?? "").trim();
  const userType = String(body.userType ?? "USER").toUpperCase() === "ADMIN" ? "ADMIN" : "USER";
  const firstName = String(body.firstName ?? "").trim();
  const lastName = String(body.lastName ?? "").trim();
  const email = String(body.email ?? "").trim();
  const gender = String(body.gender ?? "Other").trim();
  const password = String(body.password ?? "");

  if (!username || !firstName || !lastName || !email || password.length < 4) {
    return NextResponse.json(
      { error: "All user fields and a password (>=4 chars) are required." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    return NextResponse.json(
      { error: "Username already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      userType,
      username,
      firstName,
      lastName,
      email,
      gender,
      passwordHash,
    },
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

  return NextResponse.json({ user }, { status: 201 });
}
