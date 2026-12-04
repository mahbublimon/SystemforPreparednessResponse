"use client";

import React, { useState } from "react";
import { Edit2, Plus, Trash2, Users } from "lucide-react";

interface AdminUserRow {
  id: number;
  userType: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  gender: string;
}

export function AdminUsersClient({
  initialUsers,
  currentUsername,
}: {
  initialUsers: AdminUserRow[];
  currentUsername: string;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [showAdd, setShowAdd] = useState(false);
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    username: "",
    userType: "USER",
    firstName: "",
    lastName: "",
    email: "",
    gender: "Male",
    password: "",
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Could not create user.");
      return;
    }
    setUsers((prev) => [...prev, json.user]);
    setForm({
      username: "",
      userType: "USER",
      firstName: "",
      lastName: "",
      email: "",
      gender: "Male",
      password: "",
    });
    setShowAdd(false);
  };

  const handleRoleToggle = async (u: AdminUserRow) => {
    const nextRole = u.userType === "ADMIN" ? "USER" : "ADMIN";
    const res = await fetch(
      `/api/admin/users/${encodeURIComponent(u.username)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userType: nextRole }),
      }
    );
    if (res.ok) {
      const json = await res.json();
      setUsers((prev) =>
        prev.map((row) => (row.username === u.username ? json.user : row))
      );
    }
  };

  const handleEditSave = async (u: AdminUserRow, nextEmail: string) => {
    const res = await fetch(
      `/api/admin/users/${encodeURIComponent(u.username)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail }),
      }
    );
    if (res.ok) {
      const json = await res.json();
      setUsers((prev) =>
        prev.map((row) => (row.username === u.username ? json.user : row))
      );
      setEditingUsername(null);
    }
  };

  const handleDelete = async (username: string) => {
    setError(null);
    const res = await fetch(
      `/api/admin/users/${encodeURIComponent(username)}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Delete failed");
      return;
    }
    setUsers((prev) => prev.filter((u) => u.username !== username));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Admin User Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Role-based account administration (ADMIN / USER). Passwords are stored exclusively as bcrypt hashes.
          </p>
        </div>

        <button
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Add User
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-500">
          {error}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Username"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="First Name"
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Last Name"
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <select
            value={form.userType}
            onChange={(e) => setForm({ ...form, userType: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <input
            required
            type="password"
            minLength={4}
            placeholder="Initial Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Create Account
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Gender</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {users.map((u) => (
                <tr key={u.username}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-emerald-500" />
                    {u.username}
                  </td>
                  <td className="px-4 py-3">
                    {u.firstName} {u.lastName}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {editingUsername === u.username ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const input = e.currentTarget.elements.namedItem(
                            "email"
                          ) as HTMLInputElement;
                          handleEditSave(u, input.value);
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          name="email"
                          defaultValue={u.email}
                          className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs"
                        />
                        <button
                          type="submit"
                          className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      u.email
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{u.gender}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleRoleToggle(u)}
                      disabled={u.username === currentUsername}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.userType === "ADMIN"
                          ? "bg-violet-500/15 text-violet-500"
                          : "bg-sky-500/15 text-sky-500"
                      } disabled:opacity-60`}
                      title="Click to toggle role"
                    >
                      {u.userType}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <button
                      onClick={() =>
                        setEditingUsername(
                          editingUsername === u.username ? null : u.username
                        )
                      }
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit email"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(u.username)}
                      disabled={u.username === currentUsername}
                      className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10 disabled:opacity-40"
                      title="Delete user"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
