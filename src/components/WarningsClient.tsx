"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  Globe,
  MapPin,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

interface RegionItem {
  regionId: string;
  name: string;
  population: number | null;
  vulnerability: string | null;
  infrastructure: string | null;
  historicalDisasterData: string | null;
}

interface GeocodeHit {
  id: string;
  regionId?: string;
  name: string;
  admin1: string | null;
  country: string | null;
  countryCode: string | null;
  iso3: string | null;
  latitude: number;
  longitude: number;
}

interface WarningItem {
  id: number;
  severity: string;
  title: string | null;
  message: string | null;
  timestamp: string;
  region: { name: string } | null;
  disaster: { type: string; severity: string } | null;
}

interface DecisionActionItem {
  decisionSupportId: string;
  regionId: string | null;
  time: string;
  recommendedAction: string;
  region: { name: string } | null;
}

interface HazardBreakdownItem {
  hazard: string;
  disasterId: string;
  score: number;
  probability: number;
  level: "Low" | "Medium" | "High" | "Critical";
  drivers: string[];
}

interface PredictionOutput {
  prediction: {
    regionId: string;
    regionName: string;
    country: string | null;
    latitude: number | null;
    longitude: number | null;
    predictedType: string;
    disasterId: string;
    severity: string;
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
  };
  weather: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    forecast5dPrecip?: number;
    forecast5dMaxTemp?: number;
    elevationMeters?: number;
    source: string;
  };
  seismic?: {
    nearbyQuakeCount: number;
    maxMagnitude: number;
  };
  channels: Array<{ channelId: string; name: string; description: string | null }>;
  decisionActions: Array<{
    decisionSupportId: string;
    recommendedAction: string;
    time: string;
  }>;
  createdWarning: WarningItem | null;
}

interface WarningsClientProps {
  regions: RegionItem[];
  initialWarnings: WarningItem[];
  initialDecisionActions: DecisionActionItem[];
  isAdmin: boolean;
}

const GLOBAL_PRESETS: GeocodeHit[] = [
  { id: "p1", name: "Dhaka", admin1: "Dhaka", country: "Bangladesh", countryCode: "BD", iso3: "BGD", latitude: 23.8103, longitude: 90.4125 },
  { id: "p2", name: "Tokyo", admin1: "Tokyo", country: "Japan", countryCode: "JP", iso3: "JPN", latitude: 35.6762, longitude: 139.6503 },
  { id: "p3", name: "Miami", admin1: "Florida", country: "United States", countryCode: "US", iso3: "USA", latitude: 25.7617, longitude: -80.1918 },
  { id: "p4", name: "London", admin1: "England", country: "United Kingdom", countryCode: "GB", iso3: "GBR", latitude: 51.5072, longitude: -0.1276 },
  { id: "p5", name: "Jakarta", admin1: "Jakarta", country: "Indonesia", countryCode: "ID", iso3: "IDN", latitude: -6.2088, longitude: 106.8456 },
  { id: "p6", name: "Kathmandu", admin1: "Bagmati", country: "Nepal", countryCode: "NP", iso3: "NPL", latitude: 27.7172, longitude: 85.324 },
];

export function WarningsClient({
  regions,
  initialWarnings,
  initialDecisionActions,
  isAdmin,
}: WarningsClientProps) {
  // Deduplicate regions with identical city names in legacy SQL
  const uniqueRegions = useMemo(() => {
    const seen = new Set<string>();
    return regions.filter((r) => {
      if (seen.has(r.name)) return false;
      seen.add(r.name);
      return true;
    });
  }, [regions]);

  const [mode, setMode] = useState<"global" | "region">("global");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchHits, setSearchHits] = useState<GeocodeHit[]>([]);
  const [selectedGlobal, setSelectedGlobal] = useState<GeocodeHit>(GLOBAL_PRESETS[0]);

  const [regionId, setRegionId] = useState(
    uniqueRegions.find((r) => r.regionId === "REGION000045")?.regionId ??
      uniqueRegions[0]?.regionId ??
      "REGION000045"
  );
  const [simulateWeather, setSimulateWeather] = useState(false);
  const [temperature, setTemperature] = useState(34);
  const [humidity, setHumidity] = useState(82);
  const [windSpeed, setWindSpeed] = useState(25);
  const [precipitation, setPrecipitation] = useState(12);
  const [saveWarning, setSaveWarning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionOutput | null>(null);
  const [warnings, setWarnings] = useState<WarningItem[]>(initialWarnings);
  const [decisionActions, setDecisionActions] = useState<DecisionActionItem[]>(
    initialDecisionActions
  );
  const [newActionRegion, setNewActionRegion] = useState(
    uniqueRegions[0]?.regionId ?? "REGION000045"
  );
  const [newActionText, setNewActionText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
        if (res.ok && !cancelled) {
          const json = await res.json();
          setSearchHits(json.results ?? []);
        }
      } catch {
        // Ignore transient geocode failures
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const runPrediction = async (overrideTarget?: GeocodeHit) => {
    setLoading(true);
    setError(null);
    try {
      const target = overrideTarget ?? selectedGlobal;
      const payload: Record<string, unknown> =
        mode === "region" && !overrideTarget
          ? { regionId, saveWarning }
          : {
              latitude: target.latitude,
              longitude: target.longitude,
              name: target.admin1
                ? `${target.name}, ${target.admin1}`
                : target.name,
              country: target.country,
              countryCode: target.countryCode,
              iso3: target.iso3,
              saveWarning,
            };

      if (simulateWeather) {
        payload.temperature = Number(temperature);
        payload.humidity = Number(humidity);
        payload.windSpeed = Number(windSpeed);
        payload.precipitation = Number(precipitation);
      }

      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Prediction failed");
        return;
      }
      setResult(json);
      if (json.createdWarning) {
        setWarnings((prev) => [json.createdWarning, ...prev]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPrediction();
  };

  const addDssAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActionText.trim()) return;
    const res = await fetch("/api/warnings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "dss",
        regionId: newActionRegion,
        recommendedAction: newActionText,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setDecisionActions((prev) => [json.action, ...prev]);
      setNewActionText("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Global Multi-Hazard Prediction &amp; Early Warning
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Evaluate 7 disaster probabilities anywhere on Earth using live 5-day Open-Meteo forecasts, USGS seismic proximity, and historical EM-DAT data.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Global Prediction Input Form */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-emerald-500" />
              Global Risk Predictor
            </h2>
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("global")}
                className={`rounded-md px-2 py-1 ${
                  mode === "global"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Any City / Country
              </button>
              <button
                type="button"
                onClick={() => setMode("region")}
                className={`rounded-md px-2 py-1 ${
                  mode === "region"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Monitored Hubs
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === "global" ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Search Any City or Country Worldwide
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSearchQuery(val);
                        if (val.trim().length < 2) setSearchHits([]);
                      }}
                      placeholder="e.g., Tokyo, Sylhet, Miami, Cairo, Reykjavik..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                  {searchHits.length > 0 && (
                    <div className="mt-1.5 max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800">
                      {searchHits.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          onClick={() => {
                            setSelectedGlobal(hit);
                            setSearchHits([]);
                            setSearchQuery("");
                            runPrediction(hit);
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <span className="font-medium">
                            {hit.name}
                            {hit.admin1 ? `, ${hit.admin1}` : ""}
                            {hit.country ? ` (${hit.country})` : ""}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {hit.latitude.toFixed(2)}, {hit.longitude.toFixed(2)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span className="truncate font-semibold">
                      {selectedGlobal.name}
                      {selectedGlobal.country ? `, ${selectedGlobal.country}` : ""}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0 ml-2">
                    {selectedGlobal.latitude.toFixed(2)}, {selectedGlobal.longitude.toFixed(2)}
                  </span>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 mb-1.5">Quick global hubs:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {GLOBAL_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedGlobal(p);
                          runPrediction(p);
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                          selectedGlobal.id === p.id
                            ? "bg-emerald-600 text-white border-transparent"
                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Monitored Hub Region
                </label>
                <select
                  value={regionId}
                  onChange={(e) => setRegionId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {uniqueRegions.map((r) => (
                    <option key={r.regionId} value={r.regionId}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={simulateWeather}
                onChange={(e) => setSimulateWeather(e.target.checked)}
                className="rounded border-slate-300"
              />
              Simulate custom weather override
            </label>

            {simulateWeather && (
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Humidity (%)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={humidity}
                    onChange={(e) => setHumidity(Number(e.target.value))}
                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Wind (km/h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={windSpeed}
                    onChange={(e) => setWindSpeed(Number(e.target.value))}
                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Precip (mm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={precipitation}
                    onChange={(e) => setPrecipitation(Number(e.target.value))}
                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-sm"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={saveWarning}
                onChange={(e) => setSaveWarning(e.target.checked)}
                className="rounded border-slate-300"
              />
              Publish prediction to Early Warning feed
            </label>

            {error && (
              <p className="text-xs text-rose-500 font-medium">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {loading ? "Running Global Model..." : "Evaluate Multi-Hazard Risk"}
            </button>
          </form>
        </div>

        {/* Multi-Hazard Assessment Output */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            Multi-Hazard Assessment Output
          </h2>

          {result ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                    {result.prediction.regionName}
                    {result.prediction.country ? ` (${result.prediction.country})` : ""}
                    {" · "}Weather: {result.weather.source}
                  </p>
                  <h3 className="text-xl font-bold mt-0.5">
                    Primary Threat: {result.prediction.predictedType}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {result.prediction.summary}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                      result.prediction.severity === "Critical" ||
                      result.prediction.severity === "High"
                        ? "bg-rose-500/15 text-rose-500"
                        : result.prediction.severity === "Medium"
                        ? "bg-amber-500/15 text-amber-500"
                        : "bg-emerald-500/15 text-emerald-500"
                    }`}
                  >
                    {result.prediction.severity} ({result.prediction.riskScore}/100)
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Confidence: {result.prediction.confidence}%
                  </p>
                </div>
              </div>

              {/* Telemetry + Seismic + Historical Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Temp / 5d Max</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.temperature.toFixed(1)}° /{" "}
                    {(result.weather.forecast5dMaxTemp ?? result.weather.temperature).toFixed(0)}°C
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">5d Rain Total</p>
                  <p className="font-bold mt-0.5">
                    {(result.weather.forecast5dPrecip ?? result.weather.precipitation).toFixed(1)} mm
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Wind</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.windSpeed.toFixed(1)} km/h
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">USGS 30d (500km)</p>
                  <p className="font-bold mt-0.5">
                    {result.seismic?.nearbyQuakeCount ?? 0} quakes
                    {result.seismic?.maxMagnitude ? ` (M${result.seismic.maxMagnitude.toFixed(1)})` : ""}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">EM-DAT Country</p>
                  <p className="font-bold mt-0.5">
                    {result.prediction.historicalSummary.totalEvents.toLocaleString()} events
                  </p>
                </div>
              </div>

              {/* 7-Hazard Breakdown */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-emerald-500" />
                  7-Hazard Probability Breakdown
                </h4>
                <div className="space-y-2">
                  {result.prediction.hazards.map((h) => (
                    <div
                      key={h.hazard}
                      className="rounded-lg border border-slate-100 dark:border-slate-800 p-2.5"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold">{h.hazard}</span>
                        <span className="text-slate-500">
                          {h.probability}% likelihood &middot;{" "}
                          <strong
                            className={
                              h.level === "Critical" || h.level === "High"
                                ? "text-rose-500"
                                : h.level === "Medium"
                                ? "text-amber-500"
                                : "text-emerald-500"
                            }
                          >
                            {h.level} ({h.score}/100)
                          </strong>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            h.level === "Critical" || h.level === "High"
                              ? "bg-rose-500"
                              : h.level === "Medium"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          }`}
                          style={{ width: `${h.score}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {h.drivers.join(" · ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Recommended Preparedness Actions
                </h4>
                <ul className="space-y-1 text-sm">
                  {result.prediction.recommendedActions.map((a, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {result.channels.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5" />
                    Regional Alert Channels
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {result.channels.map((ch) => (
                      <span
                        key={ch.channelId}
                        className="rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2.5 py-1 text-xs font-medium"
                      >
                        {ch.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-slate-500">
              Search for any city or country worldwide, pick a quick hub, or choose a monitored region and click <strong>Evaluate Multi-Hazard Risk</strong>.
            </div>
          )}
        </div>
      </div>

      {/* Active Early Warnings + Decision Support Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            Early Warning Log ({warnings.length})
          </h2>
          <div className="mt-4 space-y-3 max-h-96 overflow-y-auto pr-1">
            {warnings.map((w) => (
              <div
                key={w.id}
                className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {w.title ?? w.disaster?.type ?? "Warning"}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      w.severity === "Critical" || w.severity === "High"
                        ? "bg-rose-500/15 text-rose-500"
                        : "bg-amber-500/15 text-amber-500"
                    }`}
                  >
                    {w.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {w.message}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {w.region?.name ?? "Global"} &middot;{" "}
                  {new Date(w.timestamp).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <ClipboardList className="h-4 w-4 text-emerald-500" />
            Decision Support System Protocols ({decisionActions.length})
          </h2>

          {isAdmin && (
            <form onSubmit={addDssAction} className="mt-3 flex gap-2">
              <select
                value={newActionRegion}
                onChange={(e) => setNewActionRegion(e.target.value)}
                className="w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
              >
                {uniqueRegions.map((r) => (
                  <option key={r.regionId} value={r.regionId}>
                    {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newActionText}
                onChange={(e) => setNewActionText(e.target.value)}
                placeholder="Add recommended action protocol..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Add
              </button>
            </form>
          )}

          <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {decisionActions.map((a) => (
              <div
                key={a.decisionSupportId}
                className="rounded-lg border border-slate-100 dark:border-slate-800 p-3"
              >
                <p className="text-sm font-medium">{a.recommendedAction}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {a.decisionSupportId} &middot; {a.region?.name ?? a.regionId} &middot;{" "}
                  {new Date(a.time).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
