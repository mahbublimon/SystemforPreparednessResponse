import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { iso2ToIso3, REGION_COUNTRY_MAP } from "@/lib/iso";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=6&language=en&format=json`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (res.ok) {
      const json = await res.json();
      const rawResults = Array.isArray(json.results) ? json.results : [];
      const results = rawResults.map(
        (item: {
          id: number;
          name: string;
          latitude: number;
          longitude: number;
          country?: string;
          country_code?: string;
          admin1?: string;
          population?: number;
        }) => ({
          id: String(item.id),
          name: item.name,
          admin1: item.admin1 ?? null,
          country: item.country ?? null,
          countryCode: item.country_code ?? null,
          iso3: iso2ToIso3(item.country_code),
          latitude: item.latitude,
          longitude: item.longitude,
          population: item.population ?? null,
        })
      );
      return NextResponse.json({ source: "open-meteo-geocoding", results });
    }
  } catch {
    // Fallback to local monitored regions
  }

  const regions = await prisma.region.findMany({
    where: { name: { contains: q } },
    take: 6,
  });

  return NextResponse.json({
    source: "local-regions",
    results: regions.map((r) => ({
      id: r.regionId,
      regionId: r.regionId,
      name: r.name,
      admin1: null,
      country: REGION_COUNTRY_MAP[r.name] ?? null,
      countryCode: null,
      iso3: REGION_COUNTRY_MAP[r.name] ?? null,
      latitude: r.latitude,
      longitude: r.longitude,
      population: r.population,
    })),
  });
}
