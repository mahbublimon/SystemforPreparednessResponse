import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  80: "Rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Severe thunderstorm with hail",
};

export async function GET(req: NextRequest) {
  const regionId = req.nextUrl.searchParams.get("regionId") ?? "REGION000045";

  const region = await prisma.region.findUnique({ where: { regionId } });
  const lat = region?.latitude ?? 23.8103;
  const lon = region?.longitude ?? 90.4125;
  const regionName = region?.name ?? "Dhaka Metropolitan Area";

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto&forecast_days=5`;
    const response = await fetch(url, { next: { revalidate: 300 } });

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const data = await response.json();
    const current = data.current ?? {};
    const daily = data.daily ?? {};

    const weatherCode = Number(current.weather_code ?? 0);
    const forecastDays = (daily.time ?? []).map((date: string, i: number) => ({
      date,
      tempMax: daily.temperature_2m_max?.[i] ?? null,
      tempMin: daily.temperature_2m_min?.[i] ?? null,
      precipitationSum: daily.precipitation_sum?.[i] ?? 0,
      condition:
        WEATHER_CODE_LABELS[Number(daily.weather_code?.[i] ?? 0)] ?? "Variable",
    }));

    return NextResponse.json({
      source: "open-meteo",
      regionId,
      regionName,
      latitude: lat,
      longitude: lon,
      current: {
        temperature: Number(current.temperature_2m ?? 26),
        humidity: Number(current.relative_humidity_2m ?? 70),
        windSpeed: Number(current.wind_speed_10m ?? 10),
        precipitation: Number(current.precipitation ?? 0),
        condition: WEATHER_CODE_LABELS[weatherCode] ?? "Clear",
        observedAt: current.time ?? new Date().toISOString(),
      },
      forecast: forecastDays,
    });
  } catch {
    // Graceful fallback to stored WeatherReading
    const stored = await prisma.weatherReading.findFirst({
      where: { regionId },
      orderBy: { recordedAt: "desc" },
    });
    const fallback =
      stored ??
      (await prisma.weatherReading.findFirst({
        orderBy: { recordedAt: "desc" },
      }));

    return NextResponse.json({
      source: "database-fallback",
      regionId,
      regionName,
      latitude: lat,
      longitude: lon,
      current: {
        temperature: fallback?.temperature ?? 28.5,
        humidity: fallback?.humidity ?? 75,
        windSpeed: fallback?.windSpeed ?? 8.9,
        precipitation: fallback?.precipitation ?? 0,
        condition: fallback?.forecastData ?? "Cached weather reading",
        observedAt: fallback?.recordedAt?.toISOString() ?? new Date().toISOString(),
      },
      forecast: [],
    });
  }
}
