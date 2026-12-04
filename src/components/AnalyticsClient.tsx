"use client";

import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Filter, Globe, Skull, TrendingUp } from "lucide-react";

interface AnalyticsData {
  summary: {
    totalDisasters: number;
    totalDeaths: number;
    minYear: number | null;
    maxYear: number | null;
  };
  filters: {
    continents: string[];
    types: string[];
  };
  byYear: Array<{ year: number; disasters: number; deaths: number }>;
  byContinent: Array<{ continent: string; disasters: number; deaths: number }>;
  byCountry: Array<{
    country: string;
    iso: string;
    disasters: number;
    deaths: number;
    population: number | null;
    density: number | null;
  }>;
  byType: Array<{ type: string; disasters: number; deaths: number }>;
}

export function AnalyticsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [continent, setContinent] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [yearFrom, setYearFrom] = useState("1920");
  const [yearTo, setYearTo] = useState("2025");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      continent,
      type,
      yearFrom,
      yearTo,
    });
    fetch(`/api/analytics?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [continent, type, yearFrom, yearTo]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Historical Disaster Analytics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Interactive analysis across 15,000+ natural disaster events joined with regional population density records.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 pb-2">
            <Filter className="h-4 w-4" />
            Filters
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Continent
            </label>
            <select
              value={continent}
              onChange={(e) => setContinent(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Continents</option>
              {data?.filters.continents.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Disaster Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Types</option>
              {data?.filters.types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              From Year
            </label>
            <input
              type="number"
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
              min={1900}
              max={2030}
              className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              To Year
            </label>
            <input
              type="number"
              value={yearTo}
              onChange={(e) => setYearTo(e.target.value)}
              min={1900}
              max={2030}
              className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            />
          </div>

          <button
            onClick={() => {
              setContinent("ALL");
              setType("ALL");
              setYearFrom("1920");
              setYearTo("2025");
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Reset
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Matching Disasters</span>
            <BarChart3 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {loading ? "..." : data?.summary.totalDisasters.toLocaleString() ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Recorded Fatalities</span>
            <Skull className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {loading ? "..." : data?.summary.totalDeaths.toLocaleString() ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Observed Time Range</span>
            <TrendingUp className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {data?.summary.minYear ?? "--"} – {data?.summary.maxYear ?? "--"}
          </p>
        </div>
      </div>

      {/* Yearly Trend Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold mb-4">
          Disasters Per Year
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.byYear ?? []}>
              <defs>
                <linearGradient id="disasterGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
              <XAxis dataKey="year" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "8px",
                  color: "#f8fafc",
                }}
              />
              <Area
                type="monotone"
                dataKey="disasters"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#disasterGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Continents & Common Types */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold mb-4">
            Most Affected Continents
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.byContinent ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="continent" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="disasters" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold mb-4">
            Most Common Disaster Types
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.byType ?? []} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="type"
                  width={120}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#f8fafc",
                  }}
                />
                <Bar dataKey="disasters" fill="#f59e0b" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Countries + Population Context Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
          <Globe className="h-4 w-4 text-emerald-500" />
          Top Affected Countries &amp; Demographic Context
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 pr-4">Country</th>
                <th className="py-2.5 pr-4">ISO</th>
                <th className="py-2.5 pr-4">Disasters</th>
                <th className="py-2.5 pr-4">Recorded Deaths</th>
                <th className="py-2.5 pr-4">Population (Ref)</th>
                <th className="py-2.5">Density (/km²)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {data?.byCountry.map((row) => (
                <tr key={row.country}>
                  <td className="py-2.5 pr-4 font-medium">{row.country}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                    {row.iso || "--"}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold">
                    {row.disasters.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-rose-500 font-medium">
                    {row.deaths.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {row.population ? row.population.toLocaleString() : "--"}
                  </td>
                  <td className="py-2.5 text-slate-500">
                    {row.density !== null ? row.density.toFixed(1) : "--"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
