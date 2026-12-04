import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();

  const updated = await prisma.resource.update({
    where: { resourceId: id },
    data: {
      ...(body.type !== undefined ? { type: String(body.type) } : {}),
      ...(body.quality !== undefined ? { quality: String(body.quality) } : {}),
      ...(body.location !== undefined ? { location: String(body.location) } : {}),
      ...(body.status !== undefined ? { status: String(body.status) } : {}),
      ...(body.source !== undefined ? { source: String(body.source) } : {}),
    },
  });

  return NextResponse.json({ resource: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.userType !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  await prisma.resource.delete({ where: { resourceId: id } });
  return NextResponse.json({ ok: true });
}
