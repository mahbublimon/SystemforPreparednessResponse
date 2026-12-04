import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const resources = await prisma.resource.findMany({
    where: {
      ...(status && status !== "ALL" ? { status } : {}),
      ...(q
        ? {
            OR: [
              { type: { contains: q } },
              { location: { contains: q } },
              { source: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { resourceId: "asc" },
  });

  return NextResponse.json({ resources });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const type = String(body.type ?? "").trim();
  const quality = body.quality ? String(body.quality).trim() : null;
  const location = String(body.location ?? "").trim();
  const status = String(body.status ?? "Available").trim();
  const source = body.source ? String(body.source).trim() : null;

  if (!type || !location) {
    return NextResponse.json(
      { error: "Resource type and location are required." },
      { status: 400 }
    );
  }

  const resourceId = `RES${Date.now().toString().slice(-6)}`;
  const created = await prisma.resource.create({
    data: { resourceId, type, quality, location, status, source },
  });

  return NextResponse.json({ resource: created }, { status: 201 });
}
