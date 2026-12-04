"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageSquare, Send, Trash2 } from "lucide-react";

interface ForumPostItem {
  postId: number;
  username: string;
  postTitle: string;
  postContent: string;
  postDate: string;
  author: {
    firstName: string;
    lastName: string;
    userType: string;
  };
}

export function CommunityClient({
  initialPosts,
  currentUsername,
  isAdmin,
}: {
  initialPosts: ForumPostItem[];
  currentUsername: string | null;
  isAdmin: boolean;
}) {
  const [posts, setPosts] = useState<ForumPostItem[]>(initialPosts);
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postTitle, postContent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to publish post.");
        return;
      }
      setPosts((prev) => [json.post, ...prev]);
      setPostTitle("");
      setPostContent("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (postId: number) => {
    const res = await fetch(`/api/forum?postId=${postId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.postId !== postId));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Community Forum</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Share on-the-ground weather updates, heatwave reports, and neighborhood preparedness tips.
        </p>
      </div>

      {/* Create Post */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {currentUsername ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <h2 className="text-sm font-semibold">Create a Situation Report</h2>
            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Post title (e.g., Heatwave advisory in Rajshahi)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Describe local conditions, shelter availability, or urgent observations..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            {error && <p className="text-xs text-rose-500">{error}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Publishing..." : "Publish Post"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Sign in to publish community alerts or local weather reports.
            </p>
            <Link
              href="/login"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Sign In to Post
            </Link>
          </div>
        )}
      </div>

      {/* Posts Feed */}
      <div className="space-y-4">
        {posts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            No community posts yet.
          </div>
        ) : (
          posts.map((post) => (
            <article
              key={post.postId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold">{post.postTitle}</h3>
                    <p className="text-xs text-slate-500">
                      Posted by{" "}
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {post.author.firstName} {post.author.lastName}
                      </span>{" "}
                      (@{post.username}) &middot;{" "}
                      {new Date(post.postDate).toLocaleString()}
                    </p>
                  </div>
                </div>
                {(isAdmin || currentUsername === post.username) && (
                  <button
                    onClick={() => handleDelete(post.postId)}
                    className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10"
                    title="Delete post"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {post.postContent}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
