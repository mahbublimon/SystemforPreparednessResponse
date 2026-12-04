import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const [warnings, decisionActions, regions, catalog] = await Promise.all([
    prisma.earlyWarning.findMany({
      orderBy: { timestamp: "desc" },
      include: { region: true, disaster: true, weather: true },
    }),
    prisma.decisionSupportAction.findMany({
      orderBy: { time: "desc" },
      include: { region: true },
    }),
    prisma.region.findMany({ orderBy: { name: "asc" } }),
    prisma.disasterCatalog.findMany({ orderBy: { type: "asc" } }),
  ]);

  return NextResponse.json({ warnings, decisionActions, regions, catalog });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json();
  const kind = body.kind === "dss" ? "dss" : "warning";

  if (kind === "dss") {
    const regionId = body.regionId ? String(body.regionId) : null;
    const recommendedAction = String(body.recommendedAction ?? "").trim();
    if (!recommendedAction) {
      return NextResponse.json(
        { error: "recommendedAction is required." },
        { status: 400 }
      );
    }
    const created = await prisma.decisionSupportAction.create({
      data: {
        decisionSupportId: `DS${Date.now().toString().slice(-6)}`,
        regionId,
        recommendedAction,
      },
      include: { region: true },
    });
    return NextResponse.json({ action: created }, { status: 201 });
  }

  const title = String(body.title ?? "").trim();
  const message = String(body.message ?? "").trim();
  const severity = String(body.severity ?? "Medium");
  const regionId = body.regionId ? String(body.regionId) : null;
  const disasterId = body.disasterId ? String(body.disasterId) : null;

  if (!title || !message) {
    return NextResponse.json(
      { error: "Title and message are required." },
      { status: 400 }
    );
  }

  const warning = await prisma.earlyWarning.create({
    data: { title, message, severity, regionId, disasterId },
    include: { region: true, disaster: true },
  });

  return NextResponse.json({ warning }, { status: 201 });
}
