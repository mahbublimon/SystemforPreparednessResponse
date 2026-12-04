export interface WeatherInput {
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
}

export interface RegionInput {
  regionId: string;
  name: string;
  vulnerability: string | null;
  historicalDisasterData: string | null;
}

export interface PredictionResult {
  regionId: string;
  regionName: string;
  predictedType: string;
  disasterId: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  riskScore: number;
  summary: string;
  factors: string[];
  recommendedActions: string[];
}

/**
 * Evaluates calamity risk for a region using current weather conditions,
 * regional vulnerability, and historical hazard patterns.
 */
export function evaluateDisasterRisk(
  region: RegionInput,
  weather: WeatherInput
): PredictionResult {
  let score = 20;
  const factors: string[] = [];
  const vuln = (region.vulnerability ?? "Medium").toLowerCase();
  const hist = (region.historicalDisasterData ?? "").toLowerCase();

  if (vuln === "high") {
    score += 25;
    factors.push("High regional infrastructure/population vulnerability");
  } else if (vuln === "medium") {
    score += 12;
    factors.push("Moderate regional vulnerability");
  }

  let predictedType = "General Weather Watch";
  let disasterId = "EXT_LOW";

  if (weather.precipitation >= 15 || (weather.humidity >= 85 && weather.precipitation >= 5)) {
    score += 30;
    predictedType = "Flood";
    disasterId = "FLO_MEDIUM";
    factors.push(
      `Heavy precipitation (${weather.precipitation.toFixed(1)} mm) and high humidity (${weather.humidity.toFixed(0)}%)`
    );
  } else if (weather.windSpeed >= 35) {
    score += 32;
    predictedType = "Storm";
    disasterId = "STO_HIGH";
    factors.push(`High wind speed detected (${weather.windSpeed.toFixed(1)} km/h)`);
  } else if (weather.temperature >= 35) {
    score += 25;
    if (weather.humidity <= 35 && hist.includes("fire")) {
      predictedType = "Wildfire";
      disasterId = "WIL_HIGH";
      factors.push(
        `Extreme heat (${weather.temperature.toFixed(1)}°C) with low humidity (${weather.humidity.toFixed(0)}%)`
      );
    } else {
      predictedType = "Extreme temperature";
      disasterId = "EXT_LOW";
      factors.push(`Severe heat stress (${weather.temperature.toFixed(1)}°C)`);
    }
  } else if (weather.temperature >= 30 && vuln === "high") {
    score += 18;
    predictedType = "Extreme temperature";
    disasterId = "EXT_LOW";
    factors.push(`Elevated temperature (${weather.temperature.toFixed(1)}°C) in high-vulnerability zone`);
  }

  // Incorporate historical hazards when meteorological triggers are mild
  if (predictedType === "General Weather Watch") {
    if (hist.includes("earthquake")) {
      predictedType = "Earthquake";
      disasterId = "EAR_HIGH";
      score += 18;
      factors.push("Historical seismic activity in region");
    } else if (hist.includes("flood") || hist.includes("cyclone") || hist.includes("typhoon")) {
      predictedType = "Flood";
      disasterId = "FLO_MEDIUM";
      score += 15;
      factors.push("Historical flood/cyclone exposure in region");
    } else if (hist.includes("landslide")) {
      predictedType = "Landslide";
      disasterId = "LAN_MEDIUM";
      score += 14;
      factors.push("Historical landslide susceptibility");
    } else {
      factors.push("Meteorological parameters within seasonal baseline");
    }
  }

  const clampedScore = Math.min(98, Math.max(10, score));
  let severity: PredictionResult["severity"] = "Low";
  if (clampedScore >= 80) severity = "Critical";
  else if (clampedScore >= 60) severity = "High";
  else if (clampedScore >= 38) severity = "Medium";

  const recommendedActions: string[] = [];
  if (predictedType === "Flood") {
    recommendedActions.push(
      "Monitor drainage basins and river gauges; prepare sandbags and elevated evacuation routes."
    );
  } else if (predictedType === "Storm") {
    recommendedActions.push(
      "Secure loose outdoor infrastructure, verify backup generators, and issue maritime/coastal advisories."
    );
  } else if (predictedType === "Wildfire") {
    recommendedActions.push(
      "Enforce burn bans, stage fire-suppression crews near urban-wildland interfaces, and prepare air quality alerts."
    );
  } else if (predictedType === "Extreme temperature") {
    recommendedActions.push(
      "Open public cooling centers, distribute potable water, and issue heat advisory warnings."
    );
  } else if (predictedType === "Earthquake") {
    recommendedActions.push(
      "Verify structural readiness of hospitals and bridges; broadcast Drop-Cover-Hold preparedness guidelines."
    );
  } else {
    recommendedActions.push(
      "Maintain standard readiness checks across regional emergency communication channels."
    );
  }

  return {
    regionId: region.regionId,
    regionName: region.name,
    predictedType,
    disasterId,
    severity,
    riskScore: clampedScore,
    summary: `${severity} risk of ${predictedType} in ${region.name} (${clampedScore}/100 risk index).`,
    factors,
    recommendedActions,
  };
}
