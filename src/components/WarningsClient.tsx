"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  Radio,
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

interface PredictionOutput {
  prediction: {
    regionId: string;
    regionName: string;
    predictedType: string;
    disasterId: string;
    severity: string;
    riskScore: number;
    summary: string;
    factors: string[];
    recommendedActions: string[];
  };
  weather: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    source: string;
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

export function WarningsClient({
  regions,
  initialWarnings,
  initialDecisionActions,
  isAdmin,
}: WarningsClientProps) {
  const [regionId, setRegionId] = useState(regions[0]?.regionId ?? "REGION000045");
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
    regions[0]?.regionId ?? "REGION000045"
  );
  const [newActionText, setNewActionText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const runPrediction = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { regionId, saveWarning };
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
          Early Warning &amp; Calamity Prediction Engine
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Real-time risk assessment combining live weather telemetry, regional vulnerability, and decision support protocols.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Prediction Simulator Form */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <BrainCircuit className="h-4 w-4 text-emerald-500" />
            Run Calamity Prediction
          </h2>

          <form onSubmit={runPrediction} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Target Region
              </label>
              <select
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {regions.map((r) => (
                  <option key={r.regionId} value={r.regionId}>
                    {r.name} ({r.regionId})
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={simulateWeather}
                onChange={(e) => setSimulateWeather(e.target.checked)}
                className="rounded border-slate-300"
              />
              Override live weather with custom scenario values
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
              Log &amp; publish result to Early Warning feed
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
              {loading ? "Evaluating..." : "Predict Hazard Risk"}
            </button>
          </form>
        </div>

        {/* Prediction Output */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            Assessment Output
          </h2>

          {result ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {result.prediction.regionName} &middot; Weather Source:{" "}
                    {result.weather.source}
                  </p>
                  <h3 className="text-xl font-bold mt-0.5">
                    {result.prediction.predictedType}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {result.prediction.summary}
                  </p>
                </div>
                <div className="text-right">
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
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Temp</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.temperature.toFixed(1)}°C
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Humidity</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.humidity.toFixed(0)}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Wind</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.windSpeed.toFixed(1)} km/h
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2">
                  <p className="text-slate-500">Precip</p>
                  <p className="font-bold mt-0.5">
                    {result.weather.precipitation.toFixed(1)} mm
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Contributing Risk Factors
                </h4>
                <ul className="space-y-1 text-sm">
                  {result.prediction.factors.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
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
              Select a region and click <strong>Predict Hazard Risk</strong> to evaluate live weather &amp; historical vulnerability.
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
                {regions.map((r) => (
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
