import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface UsgsFeature {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number;
    url: string;
    title: string;
    tsunami: number;
    alert: string | null;
  };
  geometry: {
    coordinates: [number, number, number];
  };
}

export async function GET() {
  const internalWarnings = await prisma.earlyWarning.findMany({
    take: 10,
    orderBy: { timestamp: "desc" },
    include: {
      region: { select: { name: true, vulnerability: true } },
      disaster: { select: { type: true, severity: true } },
    },
  });

  let earthquakes: Array<{
    id: string;
    title: string;
    place: string;
    magnitude: number;
    time: string;
    url: string;
    coordinates: [number, number, number];
    tsunami: boolean;
  }> = [];
  let liveFeedStatus = "online";

  try {
    const res = await fetch(
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson",
      { next: { revalidate: 300 } }
    );
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
    const json = await res.json();
    const features: UsgsFeature[] = Array.isArray(json.features)
      ? json.features
      : [];

    earthquakes = features.slice(0, 15).map((f) => ({
      id: f.id,
      title: f.properties.title ?? "Seismic Event",
      place: f.properties.place ?? "Unknown location",
      magnitude: Number(f.properties.mag ?? 0),
      time: new Date(f.properties.time).toISOString(),
      url: f.properties.url,
      coordinates: f.geometry?.coordinates ?? [0, 0, 0],
      tsunami: f.properties.tsunami === 1,
    }));
  } catch {
    liveFeedStatus = "offline-fallback";
  }

  return NextResponse.json({
    liveFeedStatus,
    earthquakes,
    internalWarnings,
  });
}
