"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Copy,
  Check,
  Droplets,
  Globe,
  MapPin,
  Package,
  PhoneCall,
  RefreshCw,
  Thermometer,
  Wind,
} from "lucide-react";

interface RegionOption {
  regionId: string;
  name: string;
  vulnerability: string | null;
}

interface WeatherPayload {
  source: string;
  regionId: string;
  regionName: string;
  current: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    condition: string;
    observedAt: string;
  };
  forecast: Array<{
    date: string;
    tempMax: number | null;
    tempMin: number | null;
    precipitationSum: number;
    condition: string;
  }>;
}

interface LiveDisasterPayload {
  liveFeedStatus: string;
  earthquakes: Array<{
    id: string;
    title: string;
    place: string;
    magnitude: number;
    time: string;
    url: string;
    tsunami: boolean;
  }>;
  internalWarnings: Array<{
    id: number;
    severity: string;
    title: string | null;
    message: string | null;
    timestamp: string;
    region: { name: string } | null;
    disaster: { type: string } | null;
  }>;
}

interface DashboardProps {
  stats: {
    historicalDisasters: number;
    monitoredRegions: number;
    activeWarnings: number;
    availableResources: number;
    forumPosts: number;
  };
  regions: RegionOption[];
}

const EMERGENCY_HOTLINES = [
  { label: "National Emergency Service", number: "999", badge: "24/7 Dispatch" },
  { label: "Disaster Response Hotline", number: "10941", badge: "Weather & Relief" },
  { label: "National Information Service", number: "333", badge: "Civic Guidance" },
  { label: "Fire Service & Civil Defense", number: "16163", badge: "Fire & Rescue" },
];

export function DashboardClient({ stats, regions }: DashboardProps) {
  const uniqueRegions = React.useMemo(() => {
    const seen = new Set<string>();
    return regions.filter((r) => {
      if (seen.has(r.name)) return false;
      seen.add(r.name);
      return true;
    });
  }, [regions]);
  const [selectedRegion, setSelectedRegion] = useState("REGION000045");
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [liveDisasters, setLiveDisasters] = useState<LiveDisasterPayload | null>(null);
  const [liveLoading, setLiveLoading] = useState(true);
  const [copiedNum, setCopiedNum] = useState<string | null>(null);

  const loadWeather = async (regionId: string) => {
    setWeatherLoading(true);
    try {
      const res = await fetch(`/api/weather?regionId=${encodeURIComponent(regionId)}`);
      if (res.ok) {
        setWeather(await res.json());
      }
    } finally {
      setWeatherLoading(false);
    }
  };

  const loadLiveDisasters = async () => {
    setLiveLoading(true);
    try {
      const res = await fetch("/api/disasters/live");
      if (res.ok) {
        setLiveDisasters(await res.json());
      }
    } finally {
      setLiveLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/weather?regionId=${encodeURIComponent(selectedRegion)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setWeather(json);
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRegion]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/disasters/live")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setLiveDisasters(json);
      })
      .finally(() => {
        if (!cancelled) setLiveLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const copyHotline = async (num: string) => {
    await navigator.clipboard?.writeText(num);
    setCopiedNum(num);
    setTimeout(() => setCopiedNum(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Preparedness Command Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live meteorological telemetry, active early warnings, seismic monitoring, and emergency dispatch.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/warnings"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            Run Risk Prediction
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Historical Events</span>
            <Globe className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {stats.historicalDisasters.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">EM-DAT archive records</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Monitored Regions</span>
            <MapPin className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">{stats.monitoredRegions}</p>
          <p className="mt-1 text-xs text-slate-500">Global metro hubs</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Active Warnings</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">{stats.activeWarnings}</p>
          <p className="mt-1 text-xs text-slate-500">Early warning advisories</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Available Resources</span>
            <Package className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">{stats.availableResources}</p>
          <p className="mt-1 text-xs text-slate-500">Ready-to-deploy kits</p>
        </div>
      </div>

      {/* Weather + Emergency Hotlines */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <CloudRain className="h-4 w-4 text-sky-500" />
                Live Weather Telemetry
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Source: {weather?.source === "open-meteo" ? "Open-Meteo Live API" : "Local Telemetry Cache"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium"
                aria-label="Select monitored region"
              >
                {uniqueRegions.map((r) => (
                  <option key={r.regionId} value={r.regionId}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => loadWeather(selectedRegion)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Refresh weather"
              >
                <RefreshCw className={`h-4 w-4 ${weatherLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {weather ? (
            <div className="mt-4 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {weather.regionName}
                  </p>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="text-4xl font-bold tracking-tight">
                      {weather.current.temperature.toFixed(1)}°C
                    </span>
                    <span className="rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2.5 py-0.5 text-xs font-medium">
                      {weather.current.condition}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Droplets className="h-3.5 w-3.5 text-sky-500" />
                      Humidity
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {weather.current.humidity.toFixed(0)}%
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Wind className="h-3.5 w-3.5 text-emerald-500" />
                      Wind
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {weather.current.windSpeed.toFixed(1)} km/h
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                      Precip
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {weather.current.precipitation.toFixed(1)} mm
                    </p>
                  </div>
                </div>
              </div>

              {weather.forecast.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {weather.forecast.map((day) => (
                    <div
                      key={day.date}
                      className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5 text-xs"
                    >
                      <p className="font-semibold text-slate-700 dark:text-slate-200">
                        {new Date(day.date).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                      <p className="mt-1 text-slate-500 dark:text-slate-400 truncate">
                        {day.condition}
                      </p>
                      <p className="mt-1 font-medium">
                        {day.tempMax !== null ? `${Math.round(day.tempMax)}°` : "--"} /{" "}
                        <span className="text-slate-400">
                          {day.tempMin !== null ? `${Math.round(day.tempMin)}°` : "--"}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Loading weather telemetry...
            </div>
          )}
        </div>

        {/* Emergency Hotlines */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <PhoneCall className="h-4 w-4 text-rose-500" />
            Emergency Hotlines
          </h2>
          <div className="mt-4 space-y-3">
            {EMERGENCY_HOTLINES.map((h) => (
              <div
                key={h.number}
                className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {h.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {h.badge}
                  </p>
                </div>
                <button
                  onClick={() => copyHotline(h.number)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-rose-600/10 text-rose-600 dark:text-rose-400 px-2.5 py-1 text-sm font-bold hover:bg-rose-600/20 transition-colors"
                  title="Copy hotline number"
                >
                  {h.number}
                  {copiedNum === h.number ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Seismic Feed + Active Early Warnings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Activity className="h-4 w-4 text-amber-500" />
              Latest Global Natural Disaster Feed (USGS M4.5+)
            </h2>
            <button
              onClick={loadLiveDisasters}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Refresh live disaster feed"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {liveDisasters?.earthquakes.length ? (
              liveDisasters.earthquakes.map((eq) => (
                <a
                  key={eq.id}
                  href={eq.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium">{eq.place}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(eq.time).toLocaleString()}
                      {eq.tsunami ? " · Tsunami Watch" : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-1 text-xs font-bold ${
                      eq.magnitude >= 6
                        ? "bg-rose-500/15 text-rose-500"
                        : eq.magnitude >= 5
                        ? "bg-amber-500/15 text-amber-500"
                        : "bg-emerald-500/15 text-emerald-500"
                    }`}
                  >
                    M {eq.magnitude.toFixed(1)}
                  </span>
                </a>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-slate-500">
                {liveLoading
                  ? "Fetching USGS live disaster feed..."
                  : "Live feed temporarily unavailable."}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              Active Regional Early Warnings
            </h2>
            <Link
              href="/warnings"
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-1">
            {liveDisasters?.internalWarnings.length ? (
              liveDisasters.internalWarnings.map((w) => (
                <div
                  key={w.id}
                  className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {w.title ?? w.disaster?.type ?? "Regional Advisory"}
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
              ))
            ) : (
              <p className="py-6 text-center text-sm text-slate-500">
                No active regional warnings.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
