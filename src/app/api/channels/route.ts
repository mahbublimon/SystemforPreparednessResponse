import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const [channels, regions] = await Promise.all([
    prisma.communicationChannel.findMany({
      orderBy: { channelId: "asc" },
      include: { region: { select: { name: true, vulnerability: true } } },
    }),
    prisma.region.findMany({ orderBy: { name: "asc" } }),
  ]);
  return NextResponse.json({ channels, regions });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const description = body.description ? String(body.description).trim() : null;
  const regionId = body.regionId ? String(body.regionId).trim() : null;

  if (!name) {
    return NextResponse.json(
      { error: "Channel name is required." },
      { status: 400 }
    );
  }

  const channelId = `CH${Date.now().toString().slice(-6)}`;
  const channel = await prisma.communicationChannel.create({
    data: { channelId, regionId, name, description },
    include: { region: { select: { name: true, vulnerability: true } } },
  });

  return NextResponse.json({ channel }, { status: 201 });
}
