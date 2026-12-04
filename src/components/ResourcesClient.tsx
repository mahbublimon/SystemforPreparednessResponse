"use client";

import React, { useState } from "react";
import { Package, Plus, Search, Trash2 } from "lucide-react";

interface ResourceItem {
  resourceId: string;
  type: string;
  quality: string | null;
  location: string;
  status: string;
  source: string | null;
}

export function ResourcesClient({
  initialResources,
  isAdmin,
}: {
  initialResources: ResourceItem[];
  isAdmin: boolean;
}) {
  const [resources, setResources] = useState<ResourceItem[]>(initialResources);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showAdd, setShowAdd] = useState(false);

  const [type, setType] = useState("");
  const [quality, setQuality] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("Available");
  const [source, setSource] = useState("");

  const filtered = resources.filter((r) => {
    const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
    const q = search.toLowerCase();
    const matchesQuery =
      !q ||
      r.type.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q) ||
      (r.source ?? "").toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, quality, location, status, source }),
    });
    if (res.ok) {
      const json = await res.json();
      setResources((prev) => [json.resource, ...prev]);
      setType("");
      setQuality("");
      setLocation("");
      setSource("");
      setShowAdd(false);
    }
  };

  const handleStatusChange = async (resourceId: string, nextStatus: string) => {
    const res = await fetch(`/api/resources/${encodeURIComponent(resourceId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const json = await res.json();
      setResources((prev) =>
        prev.map((r) => (r.resourceId === resourceId ? json.resource : r))
      );
    }
  };

  const handleDelete = async (resourceId: string) => {
    const res = await fetch(`/api/resources/${encodeURIComponent(resourceId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setResources((prev) => prev.filter((r) => r.resourceId !== resourceId));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Emergency Resource Inventory
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track food, medical supplies, shelters, generators, and communication kits across regions.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Resource
          </button>
        )}
      </div>

      {showAdd && isAdmin && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Resource Type (e.g., Medical Kits)"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            placeholder="Quality / Grade"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Location (e.g., Dhaka, Bangladesh)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            <option value="Available">Available</option>
            <option value="Limited">Limited</option>
            <option value="Unavailable">Unavailable</option>
          </select>
          <input
            placeholder="Source / Provider"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Save Resource
          </button>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by type, location, or source..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="Available">Available</option>
          <option value="Limited">Limited</option>
          <option value="Unavailable">Unavailable</option>
        </select>
      </div>

      {/* Resource Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Quality</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.map((r) => (
                <tr key={r.resourceId}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {r.resourceId}
                  </td>
                  <td className="px-4 py-3 font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4 text-emerald-500 shrink-0" />
                    {r.type}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.quality ?? "--"}</td>
                  <td className="px-4 py-3">{r.location}</td>
                  <td className="px-4 py-3 text-slate-500">{r.source ?? "--"}</td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <select
                        value={r.status}
                        onChange={(e) =>
                          handleStatusChange(r.resourceId, e.target.value)
                        }
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-semibold"
                      >
                        <option value="Available">Available</option>
                        <option value="Limited">Limited</option>
                        <option value="Unavailable">Unavailable</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          r.status === "Available"
                            ? "bg-emerald-500/15 text-emerald-500"
                            : r.status === "Limited"
                            ? "bg-amber-500/15 text-amber-500"
                            : "bg-rose-500/15 text-rose-500"
                        }`}
                      >
                        {r.status}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(r.resourceId)}
                        className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                        title="Delete resource"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
