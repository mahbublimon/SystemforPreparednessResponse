"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMode = "usa" | "world";

interface HazardMapProps {
  mode: MapMode;
  selectedHazard: string;
  onSelectFeature: (info: {
    name: string;
    predicted: string;
    extra?: string;
  } | null) => void;
}

const HAZARD_COLORS: Record<string, string> = {
  Biological: "#ef4444",
  "Severe Storm": "#3b82f6",
  Snowstorm: "#10b981",
  Fire: "#a855f7",
  Hurricane: "#f97316",
  Flood: "#991b1b",
  Earthquake: "#eab308",
  Storm: "#0ea5e9",
  Drought: "#d97706",
  Landslide: "#78716c",
  Epidemic: "#ec4899",
};

export function getHazardColor(predicted: string): string {
  return HAZARD_COLORS[predicted] ?? "#64748b";
}

export default function HazardMap({
  mode,
  selectedHazard,
  onSelectFeature,
}: HazardMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: mode === "usa" ? [37.8, -96.0] : [20, 10],
      zoom: mode === "usa" ? 4 : 2,
      minZoom: 2,
      maxZoom: 12,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;

    const loadLayer = async () => {
      if (geoLayerRef.current) {
        geoLayerRef.current.remove();
        geoLayerRef.current = null;
      }

      map.setView(mode === "usa" ? [37.8, -96.0] : [20, 10], mode === "usa" ? 4 : 2);

      const url =
        mode === "usa" ? "/geo/usa_map.geo.json" : "/geo/countries.geo.json";
      const res = await fetch(url);
      if (!res.ok || cancelled) return;
      const geojson = await res.json();
      if (cancelled) return;

      const layer = L.geoJSON(geojson, {
        filter: (feature) => {
          if (selectedHazard === "ALL") return true;
          const predicted = String(feature.properties?.Predicted ?? "");
          return predicted === selectedHazard;
        },
        style: (feature) => {
          const predicted = String(feature?.properties?.Predicted ?? "");
          const color = getHazardColor(predicted);
          return {
            color: "#0f172a",
            weight: 1,
            dashArray: "3, 3",
            fillColor: color,
            fillOpacity: 0.65,
          };
        },
        onEachFeature: (feature, featLayer) => {
          const name = String(feature.properties?.NAME ?? "Unknown");
          const predicted = String(
            feature.properties?.Predicted ?? "No prediction"
          );
          featLayer.bindTooltip(
            `<div style="font-size:12px;"><strong>${name}</strong><br/>Predicted: ${predicted}</div>`,
            { sticky: true }
          );
          featLayer.on({
            mouseover: (e) => {
              const target = e.target as L.Path;
              target.setStyle({ weight: 2.5, fillOpacity: 0.85 });
            },
            mouseout: (e) => {
              layer.resetStyle(e.target);
            },
            click: () => {
              onSelectFeature({
                name,
                predicted,
                extra: feature.properties?.STATE
                  ? `FIPS State Code: ${feature.properties.STATE}`
                  : undefined,
              });
            },
          });
        },
      }).addTo(map);

      geoLayerRef.current = layer;
    };

    loadLayer();

    return () => {
      cancelled = true;
    };
  }, [mode, selectedHazard, onSelectFeature]);

  return (
    <div
      ref={containerRef}
      className="h-[540px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800"
    />
  );
}
