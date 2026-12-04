"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMode = "usa" | "world";

interface LiveQuakeMarker {
  id: string;
  place: string;
  magnitude: number;
  time: string;
  coordinates: [number, number, number];
}

interface HazardMapProps {
  mode: MapMode;
  selectedHazard: string;
  showQuakes: boolean;
  quakes: LiveQuakeMarker[];
  onSelectFeature: (info: {
    name: string;
    predicted: string;
    lat: number;
    lon: number;
    country?: string;
    extra?: string;
  } | null) => void;
}

const HAZARD_COLORS: Record<string, string> = {
  Biological: "#ef4444",
  "Severe Storm": "#3b82f6",
  Snowstorm: "#10b981",
  Fire: "#a855f7",
  Wildfire: "#a855f7",
  Hurricane: "#f97316",
  Cyclone: "#f97316",
  Flood: "#991b1b",
  Earthquake: "#eab308",
  Storm: "#0ea5e9",
  "Extreme Temperature": "#f43f5e",
  Landslide: "#78716c",
  "Volcanic Activity": "#dc2626",
};

function normalizeHazardLabel(raw: string): string {
  if (raw === "Strom") return "Storm";
  return raw;
}

export function getHazardColor(predicted: string): string {
  return HAZARD_COLORS[normalizeHazardLabel(predicted)] ?? "#64748b";
}

export default function HazardMap({
  mode,
  selectedHazard,
  showQuakes,
  quakes,
  onSelectFeature,
}: HazardMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const quakeLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: mode === "world" ? [20, 10] : [37.8, -96.0],
      zoom: mode === "world" ? 2 : 4,
      minZoom: 2,
      maxZoom: 12,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      // Allow clicking ocean/unmapped points to still run coordinate prediction
      if ((e.originalEvent.target as HTMLElement)?.tagName === "DIV") {
        onSelectFeature({
          name: `Point (${e.latlng.lat.toFixed(2)}, ${e.latlng.lng.toFixed(2)})`,
          predicted: "Coordinate Assessment",
          lat: e.latlng.lat,
          lon: e.latlng.lng,
        });
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
      quakeLayerRef.current = null;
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

      map.setView(
        mode === "usa" ? [37.8, -96.0] : [20, 10],
        mode === "usa" ? 4 : 2
      );

      const url =
        mode === "usa" ? "/geo/usa_map.geo.json" : "/geo/countries.geo.json";
      const res = await fetch(url);
      if (!res.ok || cancelled) return;
      const geojson = await res.json();
      if (cancelled) return;

      const layer = L.geoJSON(geojson, {
        filter: (feature) => {
          if (selectedHazard === "ALL") return true;
          const predicted = normalizeHazardLabel(
            String(feature.properties?.Predicted ?? "")
          );
          return predicted === selectedHazard;
        },
        style: (feature) => {
          const predicted = normalizeHazardLabel(
            String(feature?.properties?.Predicted ?? "")
          );
          const color = getHazardColor(predicted);
          return {
            color: "#0f172a",
            weight: 1,
            dashArray: "3, 3",
            fillColor: color,
            fillOpacity: 0.62,
          };
        },
        onEachFeature: (feature, featLayer) => {
          const name = String(feature.properties?.NAME ?? "Unknown");
          const predicted = normalizeHazardLabel(
            String(feature.properties?.Predicted ?? "No prediction")
          );
          featLayer.bindTooltip(
            `<div style="font-size:12px;"><strong>${name}</strong><br/>Baseline Hazard: ${predicted}<br/><span style="color:#10b981;">Click for live multi-hazard prediction</span></div>`,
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
            click: (e: L.LeafletMouseEvent) => {
              L.DomEvent.stopPropagation(e);
              onSelectFeature({
                name,
                predicted,
                lat: e.latlng.lat,
                lon: e.latlng.lng,
                country: mode === "usa" ? "United States" : name,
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (quakeLayerRef.current) {
      quakeLayerRef.current.remove();
      quakeLayerRef.current = null;
    }

    if (!showQuakes || quakes.length === 0) return;

    const group = L.layerGroup();
    for (const q of quakes) {
      const [lon, lat] = q.coordinates;
      const radius = Math.max(5, q.magnitude * 2.2);
      const marker = L.circleMarker([lat, lon], {
        radius,
        color: "#facc15",
        weight: 2,
        fillColor: q.magnitude >= 6 ? "#ef4444" : "#f59e0b",
        fillOpacity: 0.85,
      });
      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>USGS M${q.magnitude.toFixed(
          1
        )}</strong><br/>${q.place}<br/>${new Date(
          q.time
        ).toLocaleDateString()}</div>`
      );
      marker.on("click", (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        onSelectFeature({
          name: q.place,
          predicted: `Earthquake M${q.magnitude.toFixed(1)}`,
          lat,
          lon,
        });
      });
      marker.addTo(group);
    }

    group.addTo(map);
    quakeLayerRef.current = group;
  }, [showQuakes, quakes, onSelectFeature]);

  return (
    <div
      ref={containerRef}
      className="h-[540px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800"
    />
  );
}
