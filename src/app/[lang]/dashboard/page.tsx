"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../context/AuthContext";
import { authFetch } from "../../../lib/authFetch";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, PieChart, Pie, Legend,
} from "recharts";
import { PERIODS, type Period } from "../../../lib/dashboard/periods";
import DeckResearch from "../../../components/dashboard/DeckResearch";

const DASHBOARD_NAVBAR_CLEARANCE = "calc(var(--navbar-height, 68px) + 1.5rem)";

interface DashboardData {
  period: string;
  kpis: {
    newUsers: number;
    newPlayers: number;
    newCreators: number;
    totalVotes: number;
    totalReviews: number;
    moderationFiltered: number;
    guestRatio: number;
  };
  funnel: { registered: number; played: number; created: number };
  dailyActivity: Array<{ date: string; votes: number; reviews: number; newUsers: number }>;
  mostPlayed: Array<{ id: string; name: string; privacy: string; plays: number; votes: number; smashRate: number }>;
  recentLists: Array<{ id: string; name: string; privacy: string; verified: string; creatorName: string; cardsCount: number; createdAt: string }>;
  topCreators: Array<{ id: string; username: string; listsCreated: number; cardsCreated: number; totalPlays: number }>;
  voteDistribution: { smashed: number; passed: number };
}

interface AnalyticsData {
  period: string;
  kpis: {
    totalEvents: number;
    sessions: number;
    users: number;
    mobileEvents: number;
    swipes: number;
    abandons: number;
  };
  trend: Array<{ date: string; events: number; swipes: number }>;
  swipeMethods: Array<{ label: string; count: number }>;
  swipeDirections: Array<{ label: string; count: number }>;
  abandonBuckets: Array<{ bucket: number; count: number }>;
  topEvents: Array<{ name: string; count: number }>;
  routes: Array<{ route: string; views: number; sessions: number }>;
}

// Drilldown types
interface CardItem { id: string; name: string; description: string | null; imageURL: string; verified: string; position: number; createdAt: string; }
interface UserListItem { id: string; name: string; privacy: string; verified: string; cardsCount: number; createdAt: string; }
interface ModerationEntry { id: string; cardId: string | null; cardName: string | null; cardDescription: string | null; imageURL: string | null; listId: string | null; listName: string | null; creatorId: string; creatorUsername: string; reason: string | null; moderationType: string; manuallyVerified: boolean; createdAt: string; }

type DrilldownState =
  | { type: "list-cards"; title: string; listId: string }
  | { type: "user-lists"; title: string; userId: string }
  | { type: "moderation-log"; title: string }
  | null;

// --- Sorting utilities ---
type SortDir = "asc" | "desc";

function useSort<T>(data: T[], initialKey: keyof T, initialDir: SortDir = "desc") {
  const [sortKey, setSortKey] = useState<keyof T | null>(initialKey);
  const [sortDir, setSortDir] = useState<SortDir | null>(initialDir);

  const toggleSort = (key: keyof T) => {
    if (sortKey === key) {
      if (sortDir === "desc") setSortDir("asc");
      else if (sortDir === "asc") { setSortKey(null); setSortDir(null); }
      else { setSortDir("desc"); }
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sorted = useMemo(() => {
    if (!sortKey || !sortDir) return data;
    return [...data].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av ?? "").localeCompare(String(bv ?? ""));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir]);

  return { sorted, sortKey, sortDir, toggleSort };
}

function SortableTh({ label, active, dir, onClick, className }: { label: string; active: boolean; dir: SortDir | null; onClick: () => void; className?: string }) {
  return (
    <th
      className={`cursor-pointer select-none pb-2 font-medium transition-colors hover:text-zinc-300 ${className || "pr-4"}`}
      onClick={onClick}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className={`text-[10px] ${active ? "text-zinc-200" : "text-zinc-600"}`}>
          {active && dir ? (dir === "asc" ? "▲" : "▼") : "⇅"}
        </span>
      </span>
    </th>
  );
}

const COLORS = {
  votes: "#a1a1aa",
  reviews: "#60a5fa",
  newUsers: "#34d399",
  smash: "#34d399",
  pass: "#f87171",
  funnel: ["#a1a1aa", "#60a5fa", "#34d399"],
};

function PrivacyBadge({ privacy }: { privacy: string }) {
  const styles: Record<string, string> = {
    public: "bg-emerald-900/40 text-emerald-300 border-emerald-700/50",
    unlisted: "bg-amber-900/40 text-amber-300 border-amber-700/50",
    private: "bg-zinc-800 text-zinc-400 border-zinc-700",
  };
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${styles[privacy] || styles.private}`}>
      {privacy}
    </span>
  );
}

function KpiCard({ label, value, sub, onClick }: { label: string; value: string | number; sub?: string; onClick?: () => void }) {
  return (
    <div
      className={`rounded-xl border border-zinc-800 bg-zinc-900 p-4 ${onClick ? "cursor-pointer transition-colors hover:border-zinc-600 hover:bg-zinc-800/80" : ""}`}
      onClick={onClick}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-zinc-100">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

function DrilldownModal({ state, onClose }: { state: DrilldownState; onClose: () => void }) {
  const [cards, setCards] = useState<CardItem[]>([]);
  const [userLists, setUserLists] = useState<UserListItem[]>([]);
  const [modEntries, setModEntries] = useState<ModerationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [verifyingEntryId, setVerifyingEntryId] = useState<string | null>(null);
  const { sorted: sortedUserLists, sortKey: ulSortKey, sortDir: ulSortDir, toggleSort: ulToggleSort } = useSort<UserListItem>(userLists, "createdAt", "desc");

  useEffect(() => {
    if (!state) return;
    setLoading(true);
    setCards([]); setUserLists([]); setModEntries([]);
    setExpandedEntryId(null);
    setVerifyingEntryId(null);

    let url = "";
    if (state.type === "list-cards") url = `/api/dashboard/drilldown?type=list-cards&listId=${state.listId}`;
    else if (state.type === "user-lists") url = `/api/dashboard/drilldown?type=user-lists&userId=${state.userId}`;
    else url = "/api/dashboard/drilldown?type=moderation-log";

    authFetch(url)
      .then((res) => res.json())
      .then((json) => {
        if (state.type === "list-cards") setCards(json.cards || []);
        else if (state.type === "user-lists") setUserLists(json.lists || []);
        else setModEntries(json.entries || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [state]);

  if (!state) return null;

  const verifyEntry = async (entryId: string) => {
    setVerifyingEntryId(entryId);
    try {
      const res = await authFetch("/api/dashboard/moderation-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId }),
      });
      if (res.ok) {
        setModEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, manuallyVerified: true } : e)));
        setExpandedEntryId(null);
      }
    } catch {
      // ignore - entry stays expandable for retry
    } finally {
      setVerifyingEntryId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70" />
      <div
        className="relative max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-zinc-100">{state.title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {loading && <p className="py-8 text-center text-sm text-zinc-500">Loading...</p>}

        {!loading && state.type === "list-cards" && (
          cards.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">No cards in this deck</p> :
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {cards.map((c) => (
              <div key={c.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                <div className="mb-2 aspect-[3/4] overflow-hidden rounded-md bg-zinc-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.imageURL} alt={c.name} className="h-full w-full object-cover" loading="lazy" crossOrigin="anonymous" />
                </div>
                <p className="truncate text-xs font-medium text-zinc-200">{c.name}</p>
                <p className={`text-xs ${c.verified === "verified" ? "text-emerald-400" : "text-zinc-500"}`}>{c.verified === "verified" ? "Verified" : c.verified}</p>
              </div>
            ))}
          </div>
        )}

        {!loading && state.type === "user-lists" && (
          userLists.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">No decks by this user</p> :
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                <SortableTh label="Name" active={ulSortKey === "name"} dir={ulSortDir} onClick={() => ulToggleSort("name")} />
                <SortableTh label="Privacy" active={ulSortKey === "privacy"} dir={ulSortDir} onClick={() => ulToggleSort("privacy")} />
                <SortableTh label="Verified" active={ulSortKey === "verified"} dir={ulSortDir} onClick={() => ulToggleSort("verified")} />
                <SortableTh label="Cards" active={ulSortKey === "cardsCount"} dir={ulSortDir} onClick={() => ulToggleSort("cardsCount")} />
                <SortableTh label="Created" active={ulSortKey === "createdAt"} dir={ulSortDir} onClick={() => ulToggleSort("createdAt")} className="" />
              </tr>
            </thead>
            <tbody>
              {sortedUserLists.map((l) => (
                <tr key={l.id} className="border-b border-zinc-800/50">
                  <td className="py-2 pr-4 font-medium text-zinc-200">{l.name}</td>
                  <td className="py-2 pr-4"><PrivacyBadge privacy={l.privacy} /></td>
                  <td className="py-2 pr-4 text-xs text-zinc-400">{l.verified === "verified" ? "Yes" : "No"}</td>
                  <td className="py-2 pr-4 text-zinc-400">{l.cardsCount}</td>
                  <td className="py-2 text-zinc-400">{l.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!loading && state.type === "moderation-log" && (
          modEntries.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">No moderation events logged yet</p> :
          <div className="space-y-3">
            {modEntries.map((e) => {
              const isCard = e.moderationType === "card_content";
              const clickable = isCard && !e.manuallyVerified;
              const expanded = expandedEntryId === e.id;
              return (
                <div
                  key={e.id}
                  className={`rounded-lg border border-zinc-800 bg-zinc-950 p-3 ${clickable ? "cursor-pointer transition-colors hover:border-zinc-600" : ""}`}
                  onClick={clickable ? () => setExpandedEntryId(expanded ? null : e.id) : undefined}
                >
                  <div className="flex gap-3">
                    {e.imageURL && (
                      <div className="h-16 w-12 flex-shrink-0 overflow-hidden rounded bg-zinc-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.imageURL} alt={e.cardName || ""} className="h-full w-full object-cover" loading="lazy" crossOrigin="anonymous" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-zinc-200">{e.cardName || e.listName || "Unknown"}</p>
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">{e.moderationType}</span>
                        {e.manuallyVerified && (
                          <span className="rounded-full border border-emerald-700/50 bg-emerald-900/40 px-2 py-0.5 text-xs font-medium text-emerald-300">Manually verified</span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">by {e.creatorUsername} {e.listName ? `in ${e.listName}` : ""} - {e.createdAt}</p>
                      {e.reason && <p className="mt-1 text-xs text-red-400/80">{e.reason}</p>}
                    </div>
                  </div>
                  {expanded && (
                    <div className="mt-3 flex justify-end gap-2 border-t border-zinc-800 pt-3">
                      <button
                        onClick={(ev) => { ev.stopPropagation(); setExpandedEntryId(null); }}
                        className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-700"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={(ev) => { ev.stopPropagation(); verifyEntry(e.id); }}
                        disabled={verifyingEntryId === e.id}
                        className="rounded-lg border border-emerald-700/50 bg-emerald-900/40 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-900/70 disabled:opacity-50"
                      >
                        {verifyingEntryId === e.id ? "Verifying..." : "Verify"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 shadow-xl">
      <p className="mb-1 text-xs font-medium text-zinc-400">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-sm font-semibold" style={{ color: entry.color }}>
          {entry.name}: {entry.value.toLocaleString()}
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [period, setPeriod] = useState<Period>("7d");
  const [view, setView] = useState<"overview" | "analytics" | "research">("overview");
  const [data, setData] = useState<DashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<string>("all");
  const [drilldown, setDrilldown] = useState<DrilldownState>(null);

  const topCreatorsSort = useSort(data?.topCreators ?? [], "totalPlays" as keyof DashboardData["topCreators"][number], "desc");
  const mostPlayedSort = useSort(data?.mostPlayed ?? [], "plays" as keyof DashboardData["mostPlayed"][number], "desc");
  const recentListsSort = useSort(data?.recentLists ?? [], "createdAt" as keyof DashboardData["recentLists"][number], "desc");
  const topEventsSort = useSort(analytics?.topEvents ?? [], "count" as keyof AnalyticsData["topEvents"][number], "desc");
  const routesSort = useSort(analytics?.routes ?? [], "views" as keyof AnalyticsData["routes"][number], "desc");

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/"); return; }

    let active = true;
    authFetch("/api/dashboard")
      .then((res) => {
        if (!active) return;
        if (res.ok) setAuthorized(true);
        else router.replace("/");
      })
      .catch(() => { if (active) router.replace("/"); });

    return () => { active = false; };
  }, [user, loading, router]);

  const fetchData = useCallback(async (p: Period) => {
    setError(null);
    try {
      const res = await authFetch(`/api/dashboard?period=${p}`);
      if (!res.ok) throw new Error("Failed to load dashboard");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  }, []);

  useEffect(() => {
    if (authorized) fetchData(period);
  }, [authorized, period, fetchData]);

  const fetchAnalytics = useCallback(async (p: Period) => {
    setError(null);
    try {
      const res = await authFetch(`/api/dashboard/analytics?period=${p}`);
      if (!res.ok) throw new Error("Failed to load analytics");
      const json = await res.json();
      setAnalytics(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  }, []);

  useEffect(() => {
    if (authorized && view === "analytics") fetchAnalytics(period);
  }, [authorized, period, view, fetchAnalytics]);

  if (loading || authorized === null) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-zinc-950">
        <p className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Loading...</p>
      </div>
    );
  }

  const filteredLists = listFilter === "all"
    ? recentListsSort.sorted
    : recentListsSort.sorted.filter((l) => l.privacy === listFilter);

  const funnelData = data ? [
    { name: "Registered", value: data.funnel.registered },
    { name: "Played", value: data.funnel.played },
    { name: "Created", value: data.funnel.created },
  ] : [];

  const pieData = data ? [
    { name: "Smash", value: data.voteDistribution.smashed },
    { name: "Pass", value: data.voteDistribution.passed },
  ] : [];

  const deviceData = analytics ? [
    { name: "Mobile", value: analytics.kpis.mobileEvents },
    { name: "Desktop", value: Math.max(analytics.kpis.totalEvents - analytics.kpis.mobileEvents, 0) },
  ] : [];

  const abandonData = analytics ? (() => {
    const max = Math.max(analytics.abandonBuckets.length - 1, 1);
    return analytics.abandonBuckets.map((b) => ({
      name: `${Math.round((b.bucket / max) * 100)}%`,
      value: b.count,
    }));
  })() : [];

  const mobilePct = analytics && analytics.kpis.totalEvents > 0
    ? Math.round((analytics.kpis.mobileEvents / analytics.kpis.totalEvents) * 100)
    : 0;
  const abandonPct = analytics && (analytics.kpis.swipes + analytics.kpis.abandons) > 0
    ? Math.round((analytics.kpis.abandons / (analytics.kpis.swipes + analytics.kpis.abandons)) * 100)
    : 0;

  return (
    <div className="min-h-dvh bg-zinc-950 px-4 py-6 text-zinc-100 sm:px-6 lg:px-8" style={{ paddingTop: `calc(${DASHBOARD_NAVBAR_CLEARANCE} + 1.5rem)` }}>
      <div className="mx-auto max-w-7xl">
        {/* Header + Period Selector */}
        <div className="sticky z-20 -mx-4 mb-6 bg-zinc-950/95 px-4 pb-4 pt-1 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" style={{ top: DASHBOARD_NAVBAR_CLEARANCE }}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Admin Dashboard</h1>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["overview", "analytics", "research"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                    view === v
                      ? "bg-zinc-100 text-zinc-900"
                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {v === "research" ? "Deck research" : v}
                </button>
              ))}
              {/* Delimiting space between the view tabs and the time buttons */}
              {view !== "research" && <div className="mx-2 hidden h-6 w-px bg-zinc-700 sm:block" />}
              {view !== "research" && PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    period === p
                      ? "bg-zinc-100 text-zinc-900"
                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {view === "research" && <DeckResearch />}

        {error && view !== "research" && (
          <div className="mb-6 rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {view === "overview" && !data && !error && (
          <div className="flex h-64 items-center justify-center">
            <p className="text-sm text-zinc-500">Loading data...</p>
          </div>
        )}

        {view === "analytics" && !analytics && !error && (
          <div className="flex h-64 items-center justify-center">
            <p className="text-sm text-zinc-500">Loading analytics...</p>
          </div>
        )}

        {view === "overview" && data && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard label="New Users" value={data.kpis.newUsers.toLocaleString()} />
              <KpiCard label="New Players" value={data.kpis.newPlayers.toLocaleString()} />
              <KpiCard label="New Creators" value={data.kpis.newCreators.toLocaleString()} />
              <KpiCard label="Total Votes" value={data.kpis.totalVotes.toLocaleString()} />
              <KpiCard label="Filtered" value={data.kpis.moderationFiltered.toLocaleString()} sub="all-time moderation" onClick={() => setDrilldown({ type: "moderation-log", title: "Moderation Log" })} />
              <KpiCard label="Guest %" value={`${data.kpis.guestRatio}%`} />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Activity Trend */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Activity Trend</h2>
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={data.dailyActivity} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: "#71717a", fontSize: 11 }}
                      tickFormatter={(v: string) => v.slice(5)}
                    />
                    <YAxis yAxisId="votes" tick={{ fill: COLORS.votes, fontSize: 11 }} />
                    <YAxis yAxisId="reviews" orientation="right" width={28} tick={{ fill: COLORS.reviews, fontSize: 11 }} />
                    <YAxis yAxisId="newUsers" orientation="right" width={28} tick={{ fill: COLORS.newUsers, fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area yAxisId="votes" type="monotone" dataKey="votes" name="Votes" stroke={COLORS.votes} fill={COLORS.votes} fillOpacity={0.15} strokeWidth={2} />
                    <Area yAxisId="reviews" type="monotone" dataKey="reviews" name="Reviews" stroke={COLORS.reviews} fill={COLORS.reviews} fillOpacity={0.15} strokeWidth={2} />
                    <Area yAxisId="newUsers" type="monotone" dataKey="newUsers" name="New Users" stroke={COLORS.newUsers} fill={COLORS.newUsers} fillOpacity={0.15} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* User Funnel */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">User Funnel</h2>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={funnelData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#71717a", fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 12 }} width={80} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Users" radius={[0, 6, 6, 0]} barSize={32}>
                      {funnelData.map((_, i) => (
                        <Cell key={i} fill={COLORS.funnel[i]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Second Row */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Vote Distribution */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Vote Distribution</h2>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      dataKey="value"
                      nameKey="name"
                      strokeWidth={0}
                    >
                      <Cell fill={COLORS.smash} />
                      <Cell fill={COLORS.pass} />
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend
                      formatter={(value: string) => <span className="text-sm text-zinc-300">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Top Creators */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Top Creators</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                        <SortableTh label="User" active={topCreatorsSort.sortKey === "username"} dir={topCreatorsSort.sortDir} onClick={() => topCreatorsSort.toggleSort("username")} />
                        <SortableTh label="Decks" active={topCreatorsSort.sortKey === "listsCreated"} dir={topCreatorsSort.sortDir} onClick={() => topCreatorsSort.toggleSort("listsCreated")} />
                        <SortableTh label="Cards" active={topCreatorsSort.sortKey === "cardsCreated"} dir={topCreatorsSort.sortDir} onClick={() => topCreatorsSort.toggleSort("cardsCreated")} />
                        <SortableTh label="Plays" active={topCreatorsSort.sortKey === "totalPlays"} dir={topCreatorsSort.sortDir} onClick={() => topCreatorsSort.toggleSort("totalPlays")} className="" />
                      </tr>
                    </thead>
                    <tbody>
                      {topCreatorsSort.sorted.map((c) => (
                        <tr key={c.id} className="cursor-pointer border-b border-zinc-800/50 transition-colors hover:bg-zinc-800/50" onClick={() => setDrilldown({ type: "user-lists", title: `${c.username}'s Decks`, userId: c.id })}>
                          <td className="py-2 pr-4 font-medium text-zinc-200">{c.username}</td>
                          <td className="py-2 pr-4 text-zinc-400">{c.listsCreated}</td>
                          <td className="py-2 pr-4 text-zinc-400">{c.cardsCreated}</td>
                          <td className="py-2 text-zinc-400">{c.totalPlays}</td>
                        </tr>
                      ))}
                      {topCreatorsSort.sorted.length === 0 && (
                        <tr><td colSpan={4} className="py-4 text-center text-zinc-500">No data</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Most Played Lists */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Most Played Decks</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                      <SortableTh label="#" active={false} dir="desc" onClick={() => {}} className="pr-4 !cursor-default" />
                      <SortableTh label="Name" active={mostPlayedSort.sortKey === "name"} dir={mostPlayedSort.sortDir} onClick={() => mostPlayedSort.toggleSort("name")} />
                      <SortableTh label="Privacy" active={mostPlayedSort.sortKey === "privacy"} dir={mostPlayedSort.sortDir} onClick={() => mostPlayedSort.toggleSort("privacy")} />
                      <SortableTh label="Plays" active={mostPlayedSort.sortKey === "plays"} dir={mostPlayedSort.sortDir} onClick={() => mostPlayedSort.toggleSort("plays")} />
                      <SortableTh label="Votes" active={mostPlayedSort.sortKey === "votes"} dir={mostPlayedSort.sortDir} onClick={() => mostPlayedSort.toggleSort("votes")} />
                      <SortableTh label="Smash %" active={mostPlayedSort.sortKey === "smashRate"} dir={mostPlayedSort.sortDir} onClick={() => mostPlayedSort.toggleSort("smashRate")} className="" />
                    </tr>
                  </thead>
                  <tbody>
                    {mostPlayedSort.sorted.map((l, i) => (
                      <tr key={l.id} className="cursor-pointer border-b border-zinc-800/50 transition-colors hover:bg-zinc-800/50" onClick={() => setDrilldown({ type: "list-cards", title: l.name, listId: l.id })}>
                        <td className="py-2 pr-4 text-zinc-500">{i + 1}</td>
                        <td className="py-2 pr-4 font-medium text-zinc-200">{l.name}</td>
                        <td className="py-2 pr-4"><PrivacyBadge privacy={l.privacy} /></td>
                        <td className="py-2 pr-4 text-zinc-400">{l.plays}</td>
                        <td className="py-2 pr-4 text-zinc-400">{l.votes}</td>
                        <td className="py-2 text-zinc-400">{l.smashRate}%</td>
                      </tr>
                    ))}
                    {mostPlayedSort.sorted.length === 0 && (
                      <tr><td colSpan={6} className="py-4 text-center text-zinc-500">No data</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recently Created Lists */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Recently Created Decks</h2>
                <select
                  value={listFilter}
                  onChange={(e) => setListFilter(e.target.value)}
                  className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-300 outline-none focus:border-zinc-500"
                >
                  <option value="all">All</option>
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                      <SortableTh label="Name" active={recentListsSort.sortKey === "name"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("name")} />
                      <SortableTh label="Creator" active={recentListsSort.sortKey === "creatorName"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("creatorName")} />
                      <SortableTh label="Privacy" active={recentListsSort.sortKey === "privacy"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("privacy")} />
                      <SortableTh label="Verified" active={recentListsSort.sortKey === "verified"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("verified")} />
                      <SortableTh label="Cards" active={recentListsSort.sortKey === "cardsCount"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("cardsCount")} />
                      <SortableTh label="Created" active={recentListsSort.sortKey === "createdAt"} dir={recentListsSort.sortDir} onClick={() => recentListsSort.toggleSort("createdAt")} className="" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLists.map((l) => (
                      <tr key={l.id} className="cursor-pointer border-b border-zinc-800/50 transition-colors hover:bg-zinc-800/50" onClick={() => setDrilldown({ type: "list-cards", title: l.name, listId: l.id })}>
                        <td className="py-2 pr-4 font-medium text-zinc-200">{l.name}</td>
                        <td className="py-2 pr-4 text-zinc-400">{l.creatorName}</td>
                        <td className="py-2 pr-4"><PrivacyBadge privacy={l.privacy} /></td>
                        <td className="py-2 pr-4">
                          <span className={`text-xs font-medium ${l.verified === "verified" ? "text-emerald-400" : "text-zinc-500"}`}>
                            {l.verified === "verified" ? "Yes" : l.verified === "under_verification" ? "Pending" : "No"}
                          </span>
                        </td>
                        <td className="py-2 pr-4 text-zinc-400">{l.cardsCount}</td>
                        <td className="py-2 text-zinc-400">{l.createdAt}</td>
                      </tr>
                    ))}
                    {filteredLists.length === 0 && (
                      <tr><td colSpan={6} className="py-4 text-center text-zinc-500">No decks match this filter</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {view === "analytics" && analytics && (
          analytics.kpis.totalEvents === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900">
              <p className="text-sm text-zinc-500">No analytics events in this period</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <KpiCard label="Total Events" value={analytics.kpis.totalEvents.toLocaleString()} />
                <KpiCard label="Sessions" value={analytics.kpis.sessions.toLocaleString()} />
                <KpiCard label="Users" value={analytics.kpis.users.toLocaleString()} />
                <KpiCard label="Mobile %" value={`${mobilePct}%`} />
                <KpiCard label="Swipes" value={analytics.kpis.swipes.toLocaleString()} />
                <KpiCard label="Abandon Rate" value={`${abandonPct}%`} />
              </div>

              {/* Events Trend + Device Split */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Events Trend</h2>
                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={analytics.trend} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                      <YAxis yAxisId="events" tick={{ fill: COLORS.reviews, fontSize: 11 }} />
                      <YAxis yAxisId="swipes" orientation="right" width={28} tick={{ fill: COLORS.newUsers, fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Area yAxisId="events" type="monotone" dataKey="events" name="Events" stroke={COLORS.reviews} fill={COLORS.reviews} fillOpacity={0.15} strokeWidth={2} />
                      <Area yAxisId="swipes" type="monotone" dataKey="swipes" name="Swipes" stroke={COLORS.newUsers} fill={COLORS.newUsers} fillOpacity={0.15} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Device Split</h2>
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={deviceData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" nameKey="name" strokeWidth={0}>
                        <Cell fill={COLORS.reviews} />
                        <Cell fill={COLORS.votes} />
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend formatter={(value: string) => <span className="text-sm text-zinc-300">{value}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Swipe Method + Direction */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Swipe Method</h2>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={analytics.swipeMethods} margin={{ top: 5, right: 20, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 12 }} />
                      <YAxis tick={{ fill: "#71717a", fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Swipes" radius={[6, 6, 0, 0]} barSize={48}>
                        {analytics.swipeMethods.map((_, i) => (
                          <Cell key={i} fill={COLORS.funnel[i % COLORS.funnel.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Swipe Direction</h2>
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={analytics.swipeDirections} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="count" nameKey="label" strokeWidth={0}>
                        <Cell fill={COLORS.smash} />
                        <Cell fill={COLORS.pass} />
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend formatter={(value: string) => <span className="text-sm text-zinc-300">{value}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Abandon Drag Progress */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Abandon Drag Progress</h2>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={abandonData} margin={{ top: 5, right: 20, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#71717a", fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Abandons" fill={COLORS.votes} radius={[6, 6, 0, 0]} barSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Top Events + Page Views by Route */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Top Events</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                          <SortableTh label="Event" active={topEventsSort.sortKey === "name"} dir={topEventsSort.sortDir} onClick={() => topEventsSort.toggleSort("name")} />
                          <SortableTh label="Count" active={topEventsSort.sortKey === "count"} dir={topEventsSort.sortDir} onClick={() => topEventsSort.toggleSort("count")} className="" />
                        </tr>
                      </thead>
                      <tbody>
                        {topEventsSort.sorted.map((e) => (
                          <tr key={e.name} className="border-b border-zinc-800/50">
                            <td className="py-2 pr-4 font-medium text-zinc-200">{e.name}</td>
                            <td className="py-2 text-zinc-400">{e.count.toLocaleString()}</td>
                          </tr>
                        ))}
                        {topEventsSort.sorted.length === 0 && (
                          <tr><td colSpan={2} className="py-4 text-center text-zinc-500">No data</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Page Views by Route</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                          <SortableTh label="Route" active={routesSort.sortKey === "route"} dir={routesSort.sortDir} onClick={() => routesSort.toggleSort("route")} />
                          <SortableTh label="Views" active={routesSort.sortKey === "views"} dir={routesSort.sortDir} onClick={() => routesSort.toggleSort("views")} />
                          <SortableTh label="Sessions" active={routesSort.sortKey === "sessions"} dir={routesSort.sortDir} onClick={() => routesSort.toggleSort("sessions")} className="" />
                        </tr>
                      </thead>
                      <tbody>
                        {routesSort.sorted.map((r) => (
                          <tr key={r.route} className="border-b border-zinc-800/50">
                            <td className="py-2 pr-4 font-medium text-zinc-200">{r.route}</td>
                            <td className="py-2 pr-4 text-zinc-400">{r.views.toLocaleString()}</td>
                            <td className="py-2 text-zinc-400">{r.sessions.toLocaleString()}</td>
                          </tr>
                        ))}
                        {routesSort.sorted.length === 0 && (
                          <tr><td colSpan={3} className="py-4 text-center text-zinc-500">No data</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )
        )}
      </div>

      {/* Drilldown Modal */}
      {drilldown && <DrilldownModal state={drilldown} onClose={() => setDrilldown(null)} />}
    </div>
  );
}
