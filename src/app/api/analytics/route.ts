import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const continent = req.nextUrl.searchParams.get("continent") || undefined;
  const type = req.nextUrl.searchParams.get("type") || undefined;
  const yearFromParam = req.nextUrl.searchParams.get("yearFrom");
  const yearToParam = req.nextUrl.searchParams.get("yearTo");

  const where: {
    continent?: string;
    type?: string;
    year?: { gte?: number; lte?: number };
  } = {};

  if (continent && continent !== "ALL") where.continent = continent;
  if (type && type !== "ALL") where.type = type;
  if (yearFromParam || yearToParam) {
    where.year = {};
    if (yearFromParam) where.year.gte = Number(yearFromParam);
    if (yearToParam) where.year.lte = Number(yearToParam);
  }

  const [
    totals,
    byYear,
    byContinent,
    byCountry,
    byType,
    byIso,
    distinctContinents,
    distinctTypes,
    latestPop,
  ] = await Promise.all([
    prisma.allDisaster.aggregate({
      where,
      _count: { _all: true },
      _sum: { deaths: true },
      _min: { year: true },
      _max: { year: true },
    }),
    prisma.allDisaster.groupBy({
      by: ["year"],
      where: { ...where, year: where.year ?? { not: null } },
      _count: { _all: true },
      _sum: { deaths: true },
      orderBy: { year: "asc" },
    }),
    prisma.allDisaster.groupBy({
      by: ["continent"],
      where,
      _count: { _all: true },
      _sum: { deaths: true },
      orderBy: { _count: { id: "desc" } },
    }),
    prisma.allDisaster.groupBy({
      by: ["country", "iso"],
      where,
      _count: { _all: true },
      _sum: { deaths: true },
      orderBy: { _count: { id: "desc" } },
      take: 15,
    }),
    prisma.allDisaster.groupBy({
      by: ["type"],
      where,
      _count: { _all: true },
      _sum: { deaths: true },
      orderBy: { _count: { id: "desc" } },
      take: 12,
    }),
    prisma.allDisaster.groupBy({
      by: ["iso"],
      where: { ...where, iso: { not: null } },
      _count: { _all: true },
      _sum: { deaths: true },
    }),
    prisma.allDisaster.findMany({
      distinct: ["continent"],
      select: { continent: true },
      where: { continent: { not: null } },
      orderBy: { continent: "asc" },
    }),
    prisma.allDisaster.findMany({
      distinct: ["type"],
      select: { type: true },
      where: { type: { not: null } },
      orderBy: { type: "asc" },
    }),
    prisma.populationStat.findMany({
      orderBy: { year: "desc" },
    }),
  ]);

  const popByIso = new Map<
    string,
    { population: number | null; density: number | null; year: number | null }
  >();
  for (const p of latestPop) {
    if (p.iso && !popByIso.has(p.iso)) {
      popByIso.set(p.iso, {
        population: p.population,
        density: p.density,
        year: p.year,
      });
    }
  }

  return NextResponse.json({
    summary: {
      totalDisasters: totals._count._all,
      totalDeaths: totals._sum.deaths ?? 0,
      minYear: totals._min.year,
      maxYear: totals._max.year,
    },
    filters: {
      continents: distinctContinents.map((c) => c.continent).filter(Boolean),
      types: distinctTypes.map((t) => t.type).filter(Boolean),
    },
    byYear: byYear
      .filter((r) => r.year !== null)
      .map((r) => ({
        year: r.year!,
        disasters: r._count._all,
        deaths: r._sum.deaths ?? 0,
      })),
    byContinent: byContinent
      .filter((r) => r.continent)
      .map((r) => ({
        continent: r.continent!,
        disasters: r._count._all,
        deaths: r._sum.deaths ?? 0,
      })),
    byCountry: byCountry
      .filter((r) => r.country)
      .map((r) => {
        const pop = r.iso ? popByIso.get(r.iso) : undefined;
        return {
          country: r.country!,
          iso: r.iso ?? "",
          disasters: r._count._all,
          deaths: r._sum.deaths ?? 0,
          population: pop?.population ?? null,
          density: pop?.density ?? null,
        };
      }),
    byType: byType
      .filter((r) => r.type)
      .map((r) => ({
        type: r.type!,
        disasters: r._count._all,
        deaths: r._sum.deaths ?? 0,
      })),
    byIso: Object.fromEntries(
      byIso
        .filter((r) => r.iso)
        .map((r) => [
          r.iso!,
          { disasters: r._count._all, deaths: r._sum.deaths ?? 0 },
        ])
    ),
  });
}
