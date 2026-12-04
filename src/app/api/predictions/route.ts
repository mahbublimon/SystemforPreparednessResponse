import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { evaluateDisasterRisk } from "@/lib/prediction";

export async function GET() {
  const [regions, recentWarnings, catalog] = await Promise.all([
    prisma.region.findMany({ orderBy: { name: "asc" } }),
    prisma.earlyWarning.findMany({
      take: 20,
      orderBy: { timestamp: "desc" },
      include: {
        region: true,
        disaster: true,
        weather: true,
      },
    }),
    prisma.disasterCatalog.findMany({ orderBy: { type: "asc" } }),
  ]);

  return NextResponse.json({ regions, recentWarnings, catalog });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const regionId = String(body.regionId ?? "").trim();
    const saveWarning = Boolean(body.saveWarning ?? false);

    if (!regionId) {
      return NextResponse.json(
        { error: "regionId is required." },
        { status: 400 }
      );
    }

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

    // Fetch live Open-Meteo weather if coordinates exist, otherwise fallback
    let weatherInput = {
      temperature: 28,
      humidity: 70,
      windSpeed: 12,
      precipitation: 0,
    };
    let weatherSource = "stored";

    if (region.latitude !== null && region.longitude !== null) {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${region.latitude}&longitude=${region.longitude}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m`
        );
        if (res.ok) {
          const data = await res.json();
          const c = data.current ?? {};
          weatherInput = {
            temperature: Number(c.temperature_2m ?? 28),
            humidity: Number(c.relative_humidity_2m ?? 70),
            windSpeed: Number(c.wind_speed_10m ?? 12),
            precipitation: Number(c.precipitation ?? 0),
          };
          weatherSource = "open-meteo";
        }
      } catch {
        // Use latest stored reading if offline
      }
    }

    if (weatherSource === "stored") {
      const stored = await prisma.weatherReading.findFirst({
        where: { regionId },
        orderBy: { recordedAt: "desc" },
      });
      if (stored) {
        weatherInput = {
          temperature: stored.temperature ?? 28,
          humidity: stored.humidity ?? 70,
          windSpeed: stored.windSpeed ?? 12,
          precipitation: stored.precipitation ?? 0,
        };
      }
    }

    // Allow manual weather overrides for scenario simulation
    if (typeof body.temperature === "number") weatherInput.temperature = body.temperature;
    if (typeof body.humidity === "number") weatherInput.humidity = body.humidity;
    if (typeof body.windSpeed === "number") weatherInput.windSpeed = body.windSpeed;
    if (typeof body.precipitation === "number") weatherInput.precipitation = body.precipitation;

    const prediction = evaluateDisasterRisk(region, weatherInput);

    let createdWarning = null;
    if (saveWarning) {
      const weatherId = `LIVE-${Date.now()}`;
      await prisma.weatherReading.create({
        data: {
          weatherId,
          regionId: region.regionId,
          temperature: weatherInput.temperature,
          humidity: weatherInput.humidity,
          windSpeed: weatherInput.windSpeed,
          precipitation: weatherInput.precipitation,
          forecastData: `${prediction.predictedType} (${weatherSource})`,
        },
      });

      createdWarning = await prisma.earlyWarning.create({
        data: {
          weatherDataId: weatherId,
          regionId: region.regionId,
          disasterId: prediction.disasterId,
          severity: prediction.severity,
          title: `${prediction.predictedType} Watch — ${region.name}`,
          message: prediction.summary,
        },
        include: { region: true, disaster: true },
      });
    }

    return NextResponse.json({
      prediction,
      weather: { ...weatherInput, source: weatherSource },
      channels: region.channels,
      decisionActions: region.decisionActions,
      createdWarning,
    });
  } catch (err) {
    console.error("Prediction error:", err);
    return NextResponse.json(
      { error: "Failed to run prediction." },
      { status: 500 }
    );
  }
}
