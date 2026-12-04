"use client";

import React, { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Globe, Layers, MapPin } from "lucide-react";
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

export function MapClient() {
  const [mode, setMode] = useState<MapMode>("usa");
  const [selectedHazard, setSelectedHazard] = useState("ALL");
  const [selectedFeature, setSelectedFeature] = useState<{
    name: string;
    predicted: string;
    extra?: string;
  } | null>(null);

  const handleSelectFeature = useCallback(
    (info: { name: string; predicted: string; extra?: string } | null) => {
      setSelectedFeature(info);
    },
    []
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Predicted Disasters GIS Map
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Interactive choropleth layers from US state predictions and global country projections.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            onClick={() => {
              setMode("usa");
              setSelectedFeature(null);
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
          <button
            onClick={() => {
              setMode("world");
              setSelectedFeature(null);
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

        {selectedFeature && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 text-xs">
            <span className="font-bold">{selectedFeature.name}:</span>{" "}
            <span>{selectedFeature.predicted}</span>
            {selectedFeature.extra && (
              <span className="text-slate-500 ml-2">({selectedFeature.extra})</span>
            )}
          </div>
        )}
      </div>

      <HazardMap
        mode={mode}
        selectedHazard={selectedHazard}
        onSelectFeature={handleSelectFeature}
      />
    </div>
  );
}
