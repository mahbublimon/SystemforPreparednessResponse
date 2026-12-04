import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { iso2ToIso3, REGION_COUNTRY_MAP } from "@/lib/iso";
import {
  evaluateGlobalDisasterRisk,
  type HistoricalCountryStats,
  type LocationContext,
  type SeismicInput,
  type WeatherInput,
} from "@/lib/prediction";

async function resolveCountryHistoricalStats(
  iso3: string | null,
  countryName: string | null
): Promise<HistoricalCountryStats> {
  const empty: HistoricalCountryStats = {
    countryName,
    iso: iso3,
    totalEvents: 0,
    totalDeaths: 0,
    byType: {},
    populationDensity: null,
  };

  const where = iso3
    ? { iso: iso3 }
    : countryName
    ? { country: { contains: countryName } }
    : null;

  if (!where) return empty;

  const [grouped, pop] = await Promise.all([
    prisma.allDisaster.groupBy({
      by: ["type"],
      where,
      _count: { _all: true },
      _sum: { deaths: true },
    }),
    prisma.populationStat.findFirst({
      where: iso3
        ? { iso: iso3 }
        : countryName
        ? { country: { contains: countryName } }
        : undefined,
      orderBy: { year: "desc" },
    }),
  ]);

  const byType: Record<string, { count: number; deaths: number }> = {};
  let totalEvents = 0;
  let totalDeaths = 0;

  for (const row of grouped) {
    if (!row.type) continue;
    const count = row._count._all;
    const deaths = row._sum.deaths ?? 0;
    byType[row.type] = { count, deaths };
    totalEvents += count;
    totalDeaths += deaths;
  }

  return {
    countryName: pop?.country ?? countryName,
    iso: iso3 ?? pop?.iso ?? null,
    totalEvents,
    totalDeaths,
    byType,
    populationDensity: pop?.density ?? null,
  };
}

async function fetchLiveWeatherForCoords(
  lat: number,
  lon: number
): Promise<{ weather: WeatherInput; source: string }> {
  const fallback: WeatherInput = {
    temperature: 24,
    humidity: 68,
    windSpeed: 12,
    precipitation: 0,
  };

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max&timezone=auto&forecast_days=5`;
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);

    const data = await res.json();
    const c = data.current ?? {};
    const d = data.daily ?? {};

    const precipArray: number[] = Array.isArray(d.precipitation_sum)
      ? d.precipitation_sum.map(Number)
      : [];
    const maxTemps: number[] = Array.isArray(d.temperature_2m_max)
      ? d.temperature_2m_max.map(Number)
      : [];
    const minTemps: number[] = Array.isArray(d.temperature_2m_min)
      ? d.temperature_2m_min.map(Number)
      : [];
    const maxWinds: number[] = Array.isArray(d.wind_speed_10m_max)
      ? d.wind_speed_10m_max.map(Number)
      : [];
    const maxGusts: number[] = Array.isArray(d.wind_gusts_10m_max)
      ? d.wind_gusts_10m_max.map(Number)
      : [];

    const forecast5dPrecip = precipArray.reduce((a, b) => a + (b || 0), 0);

    return {
      source: "open-meteo",
      weather: {
        temperature: Number(c.temperature_2m ?? 24),
        humidity: Number(c.relative_humidity_2m ?? 68),
        windSpeed: Number(c.wind_speed_10m ?? 12),
        windGusts: Math.max(Number(c.wind_gusts_10m ?? 15), ...(maxGusts.length ? maxGusts : [0])),
        precipitation: Number(c.precipitation ?? 0),
        forecast5dPrecip,
        forecast5dMaxTemp: maxTemps.length ? Math.max(...maxTemps) : Number(c.temperature_2m ?? 24),
        forecast5dMinTemp: minTemps.length ? Math.min(...minTemps) : Number(c.temperature_2m ?? 24),
        forecast5dMaxWind: maxWinds.length ? Math.max(...maxWinds) : Number(c.wind_speed_10m ?? 12),
        weatherCode: Number(c.weather_code ?? 0),
        elevationMeters: typeof data.elevation === "number" ? data.elevation : 100,
      },
    };
  } catch {
    return { source: "baseline-fallback", weather: fallback };
  }
}

async function fetchNearbySeismic(lat: number, lon: number): Promise<SeismicInput> {
  try {
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];
    const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startDate}&latitude=${lat}&longitude=${lon}&maxradiuskm=500&minmagnitude=3.0&limit=25`;
    const res = await fetch(url, { next: { revalidate: 600 } });
    if (!res.ok) return { nearbyQuakeCount: 0, maxMagnitude: 0 };
    const data = await res.json();
    const features = Array.isArray(data.features) ? data.features : [];
    const mags = features.map((f: { properties?: { mag?: number } }) =>
      Number(f.properties?.mag ?? 0)
    );
    return {
      nearbyQuakeCount: features.length,
      maxMagnitude: mags.length ? Math.max(...mags) : 0,
    };
  } catch {
    return { nearbyQuakeCount: 0, maxMagnitude: 0 };
  }
}

export async function GET() {
  const [regions, recentWarnings, catalog] = await Promise.all([
    prisma.region.findMany({ orderBy: { name: "asc" } }),
    prisma.earlyWarning.findMany({
      take: 20,
      orderBy: { timestamp: "desc" },
      include: { region: true, disaster: true, weather: true },
    }),
    prisma.disasterCatalog.findMany({ orderBy: { type: "asc" } }),
  ]);

  return NextResponse.json({ regions, recentWarnings, catalog });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const regionId = body.regionId ? String(body.regionId).trim() : null;
    const saveWarning = Boolean(body.saveWarning ?? false);

    let location: LocationContext | null = null;
    let iso3: string | null = iso2ToIso3(body.iso3 ?? body.countryCode ?? null);
    let channels: Array<{ channelId: string; name: string; description: string | null }> = [];
    let decisionActions: Array<{ decisionSupportId: string; recommendedAction: string; time: Date }> = [];

    if (regionId) {
      const region = await prisma.region.findUnique({
        where: { regionId },
        include: {
          channels: true,
          decisionActions: { orderBy: { time: "desc" } },
        },
      });
      if (!region) {
        return NextResponse.json(
          { error: `Region '${regionId}' not found.` },
          { status: 404 }
        );
      }
      iso3 = iso3 ?? REGION_COUNTRY_MAP[region.name] ?? null;
      location = {
        locationId: region.regionId,
        name: region.name,
        country: iso3,
        latitude: region.latitude,
        longitude: region.longitude,
        vulnerability: region.vulnerability,
        historicalNotes: region.historicalDisasterData,
      };
      channels = region.channels;
      decisionActions = region.decisionActions;
    } else if (
      typeof body.latitude === "number" &&
      typeof body.longitude === "number"
    ) {
      const lat = body.latitude;
      const lon = body.longitude;
      const customName =
        String(body.name ?? "").trim() ||
        `Coordinates (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
      const country = body.country ? String(body.country).trim() : null;

      location = {
        locationId: `GLOBAL-${lat.toFixed(2)}_${lon.toFixed(2)}`,
        name: customName,
        country,
        latitude: lat,
        longitude: lon,
        vulnerability: "Medium",
        historicalNotes: null,
      };
    } else if (body.country) {
      const countryQuery = String(body.country).trim();
      // Try Open-Meteo geocoding on country name to get centroid coordinates
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          countryQuery
        )}&count=1&language=en&format=json`
      );
      const geoJson = geoRes.ok ? await geoRes.json() : {};
      const hit = geoJson.results?.[0];
      if (!hit) {
        return NextResponse.json(
          { error: `Could not locate '${countryQuery}'.` },
          { status: 404 }
        );
      }
      iso3 = iso3 ?? iso2ToIso3(hit.country_code);
      location = {
        locationId: `GLOBAL-${hit.id}`,
        name: hit.name,
        country: hit.country ?? countryQuery,
        latitude: hit.latitude,
        longitude: hit.longitude,
        vulnerability: "Medium",
        historicalNotes: null,
      };
    } else {
      return NextResponse.json(
        { error: "Provide either regionId, country, or latitude/longitude coordinates." },
        { status: 400 }
      );
    }

    const lat = location.latitude ?? 23.8103;
    const lon = location.longitude ?? 90.4125;

    const [{ weather, source: weatherSource }, seismic, historical] =
      await Promise.all([
        fetchLiveWeatherForCoords(lat, lon),
        fetchNearbySeismic(lat, lon),
        resolveCountryHistoricalStats(iso3, location.country ?? null),
      ]);

    // Allow scenario simulation overrides
    let effectiveSource = weatherSource;
    if (typeof body.temperature === "number") {
      weather.temperature = body.temperature;
      weather.forecast5dMaxTemp = Math.max(weather.forecast5dMaxTemp ?? body.temperature, body.temperature);
      effectiveSource = "simulated-override";
    }
    if (typeof body.humidity === "number") {
      weather.humidity = body.humidity;
      effectiveSource = "simulated-override";
    }
    if (typeof body.windSpeed === "number") {
      weather.windSpeed = body.windSpeed;
      weather.forecast5dMaxWind = Math.max(weather.forecast5dMaxWind ?? body.windSpeed, body.windSpeed);
      effectiveSource = "simulated-override";
    }
    if (typeof body.precipitation === "number") {
      weather.precipitation = body.precipitation;
      weather.forecast5dPrecip = Math.max(weather.forecast5dPrecip ?? 0, body.precipitation * 2);
      effectiveSource = "simulated-override";
    }

    const prediction = evaluateGlobalDisasterRisk(
      location,
      weather,
      seismic,
      historical
    );

    let createdWarning = null;
    if (saveWarning) {
      const weatherId = `LIVE-${Date.now()}`;
      await prisma.weatherReading.create({
        data: {
          weatherId,
          regionId: regionId ?? null,
          temperature: weather.temperature,
          humidity: weather.humidity,
          windSpeed: weather.windSpeed,
          precipitation: weather.precipitation,
          forecastData: `${prediction.predictedType} (${effectiveSource})`,
        },
      });

      createdWarning = await prisma.earlyWarning.create({
        data: {
          weatherDataId: weatherId,
          regionId: regionId ?? null,
          disasterId: prediction.disasterId,
          severity: prediction.severity,
          title: `${prediction.predictedType} Watch - ${location.name}`,
          message: prediction.summary,
        },
        include: { region: true, disaster: true },
      });
    }

    return NextResponse.json({
      prediction,
      weather: { ...weather, source: effectiveSource },
      seismic,
      channels,
      decisionActions,
      createdWarning,
    });
  } catch (err) {
    console.error("Prediction error:", err);
    return NextResponse.json(
      { error: "Failed to run global prediction." },
      { status: 500 }
    );
  }
}
