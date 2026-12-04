export interface WeatherInput {
  temperature: number;
  humidity: number;
  windSpeed: number;
  windGusts?: number;
  precipitation: number;
  forecast5dPrecip?: number;
  forecast5dMaxTemp?: number;
  forecast5dMinTemp?: number;
  forecast5dMaxWind?: number;
  weatherCode?: number;
  elevationMeters?: number;
}

export interface SeismicInput {
  nearbyQuakeCount: number;
  maxMagnitude: number;
  nearestDistanceKm?: number | null;
}

export interface HistoricalCountryStats {
  countryName: string | null;
  iso: string | null;
  totalEvents: number;
  totalDeaths: number;
  byType: Record<string, { count: number; deaths: number }>;
  populationDensity?: number | null;
}

export interface LocationContext {
  locationId: string;
  name: string;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  vulnerability?: string | null;
  historicalNotes?: string | null;
}

export interface HazardBreakdownItem {
  hazard:
    | "Flood"
    | "Storm"
    | "Extreme temperature"
    | "Wildfire"
    | "Landslide"
    | "Earthquake"
    | "Drought";
  disasterId: string;
  score: number;
  probability: number;
  level: "Low" | "Medium" | "High" | "Critical";
  drivers: string[];
}

export interface PredictionResult {
  regionId: string;
  regionName: string;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  predictedType: string;
  disasterId: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  riskScore: number;
  confidence: number;
  summary: string;
  factors: string[];
  recommendedActions: string[];
  hazards: HazardBreakdownItem[];
  historicalSummary: {
    countryName: string | null;
    totalEvents: number;
    totalDeaths: number;
    topHistoricalHazard: string | null;
  };
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(val)));
}

function scoreToLevel(score: number): "Low" | "Medium" | "High" | "Critical" {
  if (score >= 78) return "Critical";
  if (score >= 56) return "High";
  if (score >= 34) return "Medium";
  return "Low";
}

function scoreToProbability(score: number): number {
  // Smooth logistic mapping from 0-100 risk index to 5%-95% likelihood
  const prob = 100 / (1 + Math.exp(-(score - 52) / 14));
  return clamp(prob, 4, 96);
}

/**
 * Global Multi-Hazard Prediction Engine:
 * Combines real-time + 5-day Open-Meteo meteorological forecasts,
 * live USGS seismic proximity activity, terrain/coastal cues,
 * and historical EM-DAT country frequency + population density.
 */
export function evaluateGlobalDisasterRisk(
  location: LocationContext,
  weather: WeatherInput,
  seismic: SeismicInput,
  historical: HistoricalCountryStats
): PredictionResult {
  const vuln = (location.vulnerability ?? "").toLowerCase();
  const vulnBonus = vuln === "high" ? 10 : vuln === "medium" ? 5 : 0;
  const densityBonus =
    historical.populationDensity && historical.populationDensity > 400
      ? 8
      : historical.populationDensity && historical.populationDensity > 150
      ? 4
      : 0;

  const precip5d = weather.forecast5dPrecip ?? weather.precipitation * 2;
  const maxTemp5d = weather.forecast5dMaxTemp ?? weather.temperature;
  const minTemp5d = weather.forecast5dMinTemp ?? weather.temperature;
  const maxWind5d = weather.forecast5dMaxWind ?? weather.windSpeed;
  const gusts = weather.windGusts ?? weather.windSpeed * 1.25;
  const elevation = weather.elevationMeters ?? 100;
  const histNotes = (location.historicalNotes ?? "").toLowerCase();

  const histCount = (type: string) => historical.byType[type]?.count ?? 0;

  // 1. FLOOD RISK
  let floodScore = 8 + vulnBonus * 0.6;
  const floodDrivers: string[] = [];
  if (weather.precipitation > 0) {
    floodScore += Math.min(28, weather.precipitation * 1.4);
    floodDrivers.push(`Current rainfall ${weather.precipitation.toFixed(1)} mm/h`);
  }
  if (precip5d >= 20) {
    floodScore += Math.min(34, (precip5d - 10) * 0.45);
    floodDrivers.push(`5-day cumulative rain ${precip5d.toFixed(1)} mm`);
  }
  if (weather.humidity >= 82) {
    floodScore += 10;
    floodDrivers.push(`High atmospheric saturation (${weather.humidity.toFixed(0)}%)`);
  }
  if (elevation <= 25) {
    floodScore += 8;
    floodDrivers.push(`Low-lying elevation (${Math.round(elevation)} m ASL)`);
  }
  const histFloods = histCount("Flood");
  if (histFloods > 0) {
    floodScore += Math.min(18, Math.log10(histFloods + 1) * 9);
    floodDrivers.push(`${histFloods} historical flood events recorded`);
  } else if (histNotes.includes("flood")) {
    floodScore += 10;
    floodDrivers.push("Regional flood exposure profile");
  }

  // 2. STORM / CYCLONE RISK
  let stormScore = 7 + vulnBonus * 0.5;
  const stormDrivers: string[] = [];
  const effectiveWind = Math.max(weather.windSpeed, maxWind5d * 0.85);
  if (effectiveWind >= 20) {
    stormScore += Math.min(35, (effectiveWind - 15) * 0.9);
    stormDrivers.push(`Sustained/peak wind ${effectiveWind.toFixed(1)} km/h`);
  }
  if (gusts >= 45) {
    stormScore += Math.min(20, (gusts - 40) * 0.45);
    stormDrivers.push(`Wind gusts up to ${gusts.toFixed(1)} km/h`);
  }
  if (weather.weatherCode && weather.weatherCode >= 95) {
    stormScore += 22;
    stormDrivers.push("Active convective thunderstorm weather code");
  }
  const histStorms = histCount("Storm");
  if (histStorms > 0) {
    stormScore += Math.min(18, Math.log10(histStorms + 1) * 9);
    stormDrivers.push(`${histStorms} historical storm/cyclone events`);
  }

  // 3. EXTREME TEMPERATURE RISK (HEAT OR FREEZE)
  let tempScore = 6 + densityBonus;
  const tempDrivers: string[] = [];
  if (maxTemp5d >= 32) {
    tempScore += Math.min(48, (maxTemp5d - 29) * 3.2);
    tempDrivers.push(`Peak temperature ${maxTemp5d.toFixed(1)}°C`);
    if (weather.humidity >= 60) {
      tempScore += 10;
      tempDrivers.push(`Compounded by ${weather.humidity.toFixed(0)}% humidity`);
    }
  } else if (minTemp5d <= -5) {
    tempScore += Math.min(46, Math.abs(minTemp5d) * 1.9);
    tempDrivers.push(`Extreme cold low ${minTemp5d.toFixed(1)}°C`);
  }
  const histTemp = histCount("Extreme temperature");
  if (histTemp > 0) {
    tempScore += Math.min(16, Math.log10(histTemp + 1) * 10);
    tempDrivers.push(`${histTemp} historical extreme-temperature events`);
  }

  // 4. WILDFIRE RISK (VPD + WIND + DRYNESS)
  let fireScore = 5;
  const fireDrivers: string[] = [];
  if (maxTemp5d >= 26 && weather.humidity <= 50) {
    const dryness = (55 - weather.humidity) * 0.7;
    const heat = (maxTemp5d - 24) * 1.8;
    fireScore += Math.min(46, dryness + heat);
    fireDrivers.push(
      `Hot/dry air (${maxTemp5d.toFixed(1)}°C, ${weather.humidity.toFixed(0)}% RH)`
    );
  }
  if (precip5d < 2 && maxTemp5d >= 25) {
    fireScore += 14;
    fireDrivers.push(`Minimal 5-day rainfall (${precip5d.toFixed(1)} mm)`);
  }
  if (effectiveWind >= 22 && weather.humidity <= 55) {
    fireScore += 14;
    fireDrivers.push(`Spread-supporting wind (${effectiveWind.toFixed(1)} km/h)`);
  }
  const histFire = histCount("Wildfire");
  if (histFire > 0) {
    fireScore += Math.min(18, Math.log10(histFire + 1) * 11);
    fireDrivers.push(`${histFire} historical wildfire events`);
  }

  // 5. LANDSLIDE RISK
  let slideScore = 5;
  const slideDrivers: string[] = [];
  if (elevation >= 250 && precip5d >= 25) {
    slideScore += Math.min(40, (precip5d - 15) * 0.6) + Math.min(18, elevation / 80);
    slideDrivers.push(
      `Elevated terrain (${Math.round(elevation)} m) with ${precip5d.toFixed(1)} mm forecast rain`
    );
  } else if (precip5d >= 60) {
    slideScore += 28;
    slideDrivers.push(`Heavy soil-saturating rainfall (${precip5d.toFixed(1)} mm)`);
  }
  const histSlides = histCount("Landslide");
  if (histSlides > 0) {
    slideScore += Math.min(20, Math.log10(histSlides + 1) * 11);
    slideDrivers.push(`${histSlides} historical landslide records`);
  }

  // 6. EARTHQUAKE / SEISMIC RISK (LIVE USGS PROXIMITY + HISTORICAL)
  let quakeScore = 6 + vulnBonus * 0.5;
  const quakeDrivers: string[] = [];
  if (seismic.nearbyQuakeCount > 0) {
    quakeScore += Math.min(30, seismic.nearbyQuakeCount * 4.5);
    quakeScore += Math.min(34, Math.max(0, seismic.maxMagnitude - 2.5) * 11);
    quakeDrivers.push(
      `${seismic.nearbyQuakeCount} USGS earthquakes (max M${seismic.maxMagnitude.toFixed(1)}) within 500 km in past 30 days`
    );
  }
  const histQuakes = histCount("Earthquake");
  if (histQuakes > 0) {
    quakeScore += Math.min(22, Math.log10(histQuakes + 1) * 10);
    quakeDrivers.push(`${histQuakes} historical earthquakes in country archive`);
  } else if (histNotes.includes("earthquake")) {
    quakeScore += 12;
    quakeDrivers.push("Regional seismic fault exposure");
  }

  // 7. DROUGHT RISK
  let droughtScore = 4;
  const droughtDrivers: string[] = [];
  if (precip5d <= 1 && weather.humidity <= 45 && maxTemp5d >= 28) {
    droughtScore += 32;
    droughtDrivers.push(
      `Dry forecast (${precip5d.toFixed(1)} mm / 5d) with low humidity (${weather.humidity.toFixed(0)}%)`
    );
  }
  const histDrought = histCount("Drought");
  if (histDrought > 0) {
    droughtScore += Math.min(22, Math.log10(histDrought + 1) * 12);
    droughtDrivers.push(`${histDrought} historical drought events`);
  }

  const rawHazards: HazardBreakdownItem[] = [
    {
      hazard: "Flood",
      disasterId: "FLO_MEDIUM",
      score: clamp(floodScore),
      probability: scoreToProbability(floodScore),
      level: scoreToLevel(floodScore),
      drivers: floodDrivers.length ? floodDrivers : ["Baseline hydrological conditions"],
    },
    {
      hazard: "Storm",
      disasterId: "STO_HIGH",
      score: clamp(stormScore),
      probability: scoreToProbability(stormScore),
      level: scoreToLevel(stormScore),
      drivers: stormDrivers.length ? stormDrivers : ["Normal wind profile"],
    },
    {
      hazard: "Extreme temperature",
      disasterId: "EXT_LOW",
      score: clamp(tempScore),
      probability: scoreToProbability(tempScore),
      level: scoreToLevel(tempScore),
      drivers: tempDrivers.length ? tempDrivers : ["Seasonable temperature range"],
    },
    {
      hazard: "Wildfire",
      disasterId: "WIL_HIGH",
      score: clamp(fireScore),
      probability: scoreToProbability(fireScore),
      level: scoreToLevel(fireScore),
      drivers: fireDrivers.length ? fireDrivers : ["Low fire-weather index"],
    },
    {
      hazard: "Landslide",
      disasterId: "LAN_MEDIUM",
      score: clamp(slideScore),
      probability: scoreToProbability(slideScore),
      level: scoreToLevel(slideScore),
      drivers: slideDrivers.length ? slideDrivers : ["Low slope/saturation trigger"],
    },
    {
      hazard: "Earthquake",
      disasterId: "EAR_HIGH",
      score: clamp(quakeScore),
      probability: scoreToProbability(quakeScore),
      level: scoreToLevel(quakeScore),
      drivers: quakeDrivers.length ? quakeDrivers : ["No recent M3+ seismic clusters nearby"],
    },
    {
      hazard: "Drought",
      disasterId: "EXT_LOW",
      score: clamp(droughtScore),
      probability: scoreToProbability(droughtScore),
      level: scoreToLevel(droughtScore),
      drivers: droughtDrivers.length ? droughtDrivers : ["Adequate short-term moisture"],
    },
  ];
  const hazards = rawHazards.sort((a, b) => b.score - a.score);

  const primary = hazards[0];
  const secondary = hazards[1];
  const compositeScore = clamp(primary.score * 0.8 + secondary.score * 0.2);
  const severity = scoreToLevel(compositeScore);

  const topHistEntry = Object.entries(historical.byType).sort(
    (a, b) => b[1].count - a[1].count
  )[0];

  const factors = [
    ...primary.drivers,
    ...(secondary.score >= 34 ? [`Secondary watch: ${secondary.hazard} (${secondary.score}/100)`] : []),
  ];

  const recommendedActions = buildActionsForHazard(primary.hazard, severity);

  const confidence = clamp(
    55 +
      (historical.totalEvents > 0 ? 18 : 5) +
      (weather.forecast5dPrecip !== undefined ? 15 : 0) +
      (seismic.nearbyQuakeCount >= 0 ? 7 : 0),
    50,
    95
  );

  return {
    regionId: location.locationId,
    regionName: location.name,
    country: location.country ?? historical.countryName ?? null,
    latitude: location.latitude ?? null,
    longitude: location.longitude ?? null,
    predictedType: primary.hazard,
    disasterId: primary.disasterId,
    severity,
    riskScore: compositeScore,
    confidence,
    summary: `${severity} multi-hazard risk in ${location.name}: primary threat ${primary.hazard} (${primary.probability}% likelihood, ${compositeScore}/100 composite index).`,
    factors,
    recommendedActions,
    hazards,
    historicalSummary: {
      countryName: historical.countryName,
      totalEvents: historical.totalEvents,
      totalDeaths: historical.totalDeaths,
      topHistoricalHazard: topHistEntry ? topHistEntry[0] : null,
    },
  };
}

function buildActionsForHazard(
  hazard: HazardBreakdownItem["hazard"],
  severity: PredictionResult["severity"]
): string[] {
  const actions: string[] = [];
  if (hazard === "Flood") {
    actions.push("Monitor river gauges, storm drains, and low-lying flood corridors.");
    if (severity === "High" || severity === "Critical") {
      actions.push("Pre-position sandbags, rescue boats, and open elevated evacuation shelters.");
    }
  } else if (hazard === "Storm") {
    actions.push("Secure outdoor structures, inspect backup power generators, and monitor wind gusts.");
    if (severity === "High" || severity === "Critical") {
      actions.push("Issue coastal/marine shelter advisories and suspend high-profile transit.");
    }
  } else if (hazard === "Extreme temperature") {
    actions.push("Issue public thermal health advisories and check vulnerable populations.");
    actions.push("Prepare cooling/warming centers and potable water distribution points.");
  } else if (hazard === "Wildfire") {
    actions.push("Enforce open-burn restrictions and monitor air quality / wind shifts.");
    actions.push("Stage fire-suppression teams near wildland-urban boundaries.");
  } else if (hazard === "Landslide") {
    actions.push("Inspect steep slopes, retaining walls, and hillside road corridors.");
    actions.push("Avoid travel through known debris-flow gullies during peak rainfall.");
  } else if (hazard === "Earthquake") {
    actions.push("Verify hospital and bridge structural readiness and emergency power backups.");
    actions.push("Broadcast Drop-Cover-Hold-On preparedness protocols across local channels.");
  } else {
    actions.push("Track soil moisture reserves and coordinate agricultural water conservation.");
  }
  return actions;
}
