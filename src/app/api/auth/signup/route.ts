import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim();
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const email = String(body.email ?? "").trim();
    const gender = String(body.gender ?? "Other").trim();
    const password = String(body.password ?? "");

    if (!username || !firstName || !lastName || !email || password.length < 4) {
      return NextResponse.json(
        { error: "All fields are required (password minimum 4 characters)." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json(
        { error: "Username is already taken." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        userType: "USER",
        username,
        firstName,
        lastName,
        email,
        gender,
        passwordHash,
      },
    });

    const sessionUser = {
      id: created.id,
      username: created.username,
      userType: "USER" as const,
      firstName: created.firstName,
      lastName: created.lastName,
      email: created.email,
    };

    const token = await signSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
