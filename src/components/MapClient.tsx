"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Activity, Globe, Layers, Loader2, MapPin, ShieldAlert } from "lucide-react";
import type { MapMode } from "@/components/HazardMap";

const HazardMap = dynamic(() => import("@/components/HazardMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[540px] w-full items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-sm text-slate-500">
      Loading interactive GIS map...
    </div>
  ),
});

const LEGEND_ITEMS = [
  { label: "Biological", color: "#ef4444" },
  { label: "Severe Storm", color: "#3b82f6" },
  { label: "Hurricane", color: "#f97316" },
  { label: "Flood", color: "#991b1b" },
  { label: "Snowstorm", color: "#10b981" },
  { label: "Fire", color: "#a855f7" },
  { label: "Earthquake", color: "#eab308" },
  { label: "Storm", color: "#0ea5e9" },
];

interface LivePredictionCard {
  regionName: string;
  predictedType: string;
  severity: string;
  riskScore: number;
  confidence: number;
  summary: string;
  hazards: Array<{
    hazard: string;
    score: number;
    probability: number;
    level: string;
  }>;
  historicalSummary: {
    totalEvents: number;
    totalDeaths: number;
  };
}

export function MapClient() {
  const [mode, setMode] = useState<MapMode>("world");
  const [selectedHazard, setSelectedHazard] = useState("ALL");
  const [showQuakes, setShowQuakes] = useState(true);
  const [quakes, setQuakes] = useState<
    Array<{
      id: string;
      place: string;
      magnitude: number;
      time: string;
      coordinates: [number, number, number];
    }>
  >([]);
  const [selectedFeature, setSelectedFeature] = useState<{
    name: string;
    predicted: string;
    lat: number;
    lon: number;
    country?: string;
    extra?: string;
  } | null>(null);
  const [livePred, setLivePred] = useState<LivePredictionCard | null>(null);
  const [predLoading, setPredLoading] = useState(false);

  useEffect(() => {
    fetch("/api/disasters/live")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.earthquakes) setQuakes(json.earthquakes);
      })
      .catch(() => {});
  }, []);

  const handleSelectFeature = useCallback(
    async (
      info: {
        name: string;
        predicted: string;
        lat: number;
        lon: number;
        country?: string;
        extra?: string;
      } | null
    ) => {
      setSelectedFeature(info);
      if (!info) {
        setLivePred(null);
        return;
      }
      setPredLoading(true);
      try {
        const res = await fetch("/api/predictions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: info.lat,
            longitude: info.lon,
            name: info.name,
            country: info.country ?? info.name,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setLivePred(json.prediction);
        }
      } finally {
        setPredLoading(false);
      }
    },
    []
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Global Predicted Disasters GIS Map
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click any country, state, or seismic marker worldwide to run a live 7-hazard prediction.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setShowQuakes((v) => !v)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showQuakes
                ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                : "border-slate-200 dark:border-slate-700 text-slate-500"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Live Quakes ({quakes.length})
          </button>

          <div className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              onClick={() => {
                setMode("world");
                setSelectedFeature(null);
                setLivePred(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "world"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Global View
            </button>
            <button
              onClick={() => {
                setMode("usa");
                setSelectedFeature(null);
                setLivePred(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "usa"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              US States
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 mr-1">
            <Layers className="h-3.5 w-3.5" />
            Filter Hazard:
          </span>
          <button
            onClick={() => setSelectedHazard("ALL")}
            className={`rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
              selectedHazard === "ALL"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            All
          </button>
          {LEGEND_ITEMS.map((item) => (
            <button
              key={item.label}
              onClick={() =>
                setSelectedHazard(
                  selectedHazard === item.label ? "ALL" : item.label
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
                selectedHazard === item.label
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <HazardMap
            mode={mode}
            selectedHazard={selectedHazard}
            showQuakes={showQuakes}
            quakes={quakes}
            onSelectFeature={handleSelectFeature}
          />
        </div>

        {/* Live Click-to-Predict Side Panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <ShieldAlert className="h-4 w-4 text-emerald-500" />
              Live Location Assessment
            </h2>

            {predLoading ? (
              <div className="py-16 flex flex-col items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
                Evaluating live weather, USGS seismic, and EM-DAT history...
              </div>
            ) : selectedFeature && livePred ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {selectedFeature.lat.toFixed(2)}, {selectedFeature.lon.toFixed(2)}
                    {selectedFeature.extra ? ` · ${selectedFeature.extra}` : ""}
                  </p>
                  <h3 className="text-lg font-bold">{livePred.regionName}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Baseline GIS Layer: {selectedFeature.predicted}
                  </p>
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      Live Primary Threat: {livePred.predictedType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        livePred.severity === "Critical" ||
                        livePred.severity === "High"
                          ? "bg-rose-500/15 text-rose-500"
                          : livePred.severity === "Medium"
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-emerald-500/15 text-emerald-500"
                      }`}
                    >
                      {livePred.severity} ({livePred.riskScore}/100)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {livePred.summary}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Top Hazard Likelihoods
                  </p>
                  {livePred.hazards.slice(0, 5).map((h) => (
                    <div key={h.hazard} className="text-xs">
                      <div className="flex justify-between mb-0.5">
                        <span className="font-medium">{h.hazard}</span>
                        <span className="text-slate-500">
                          {h.probability}% ({h.score}/100)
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
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-xs text-slate-500">
                  <p>
                    EM-DAT Country History:{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {livePred.historicalSummary.totalEvents.toLocaleString()}
                    </strong>{" "}
                    events (
                    <strong className="text-rose-500">
                      {livePred.historicalSummary.totalDeaths.toLocaleString()}
                    </strong>{" "}
                    deaths)
                  </p>
                  <p className="mt-1">Model Confidence: {livePred.confidence}%</p>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                Click any country, US state, or earthquake circle on the map to evaluate live multi-hazard predictions.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
