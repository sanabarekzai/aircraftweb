'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Member {
  username: string;
  isAdmin: boolean;
  joinedAt: string;
  flightLogsCount: number;
  favoritesCount: number;
  reviewsCount: number;
  badgesEarned: number;
  totalFlightHours: number;
  latestBadge: { name: string; icon: string; tier: string } | null;
}

type Metric = 'hours' | 'badges' | 'reviews' | 'hangar';

interface LeaderboardEntry {
  rank: number;
  username: string;
  isAdmin: boolean;
  value: number;
}

interface ActivityItem {
  type: 'review' | 'badge' | 'log' | 'member';
  createdAt: string;
  username: string;
  text: string;
  aircraftSlug?: string;
}

const METRIC_TABS: { key: Metric; label: string; unit: string }[] = [
  { key: 'hours', label: 'Flight Hours', unit: 'h' },
  { key: 'badges', label: 'Badges', unit: 'badges' },
  { key: 'reviews', label: 'Reviews', unit: 'reviews' },
  { key: 'hangar', label: 'Hangar', unit: 'aircraft' },
];

const RANK_ICONS = ['🥇', '🥈', '🥉'];

const ACTIVITY_ICONS: Record<ActivityItem['type'], string> = {
  review: '📝',
  badge: '🏅',
  log: '🛩️',
  member: '👋',
};

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function CommunityPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [metric, setMetric] = useState<Metric>('hours');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);

  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  // Member directory with debounced search
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoading(true);
      fetch(`/api/users${query.trim() ? `?query=${encodeURIComponent(query.trim())}` : ''}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { members: [] }))
        .then((data) => {
          if (!cancelled) setMembers(data.members || []);
        })
        .catch(() => {
          // aborted or network error — keep current list
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  // Leaderboard (re-fetched when the metric changes)
  useEffect(() => {
    let cancelled = false;
    setLeaderboardLoading(true);
    fetch(`/api/leaderboard?metric=${metric}&limit=10`)
      .then((response) => (response.ok ? response.json() : { entries: [] }))
      .then((data) => {
        if (!cancelled) setLeaderboard(data.entries || []);
      })
      .catch(() => {
        // keep previous entries on network error
      })
      .finally(() => {
        if (!cancelled) setLeaderboardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [metric]);

  // Activity feed
  useEffect(() => {
    let cancelled = false;
    fetch('/api/activity?limit=15')
      .then((response) => (response.ok ? response.json() : { activity: [] }))
      .then((data) => {
        if (!cancelled) setActivity(data.activity || []);
      })
      .catch(() => {
        // keep empty feed
      })
      .finally(() => {
        if (!cancelled) setActivityLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeMetric = METRIC_TABS.find((m) => m.key === metric)!;

  return (
    <main className="min-h-screen bg-slate-900 text-slate-100 p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Community</h1>
            <p className="text-slate-400 mt-1">
              Meet the aviators of Phantom Aero — leaderboards, activity, hangars, and badges.
            </p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search members..."
            className="w-full sm:w-72 px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent"
            aria-label="Search members by username"
          />
        </div>

        {/* Leaderboard */}
        <div className="bg-panel rounded-lg p-6 shadow-lg mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Top Aviators</h2>
            <div className="flex gap-1 bg-slate-800/70 rounded-lg p-1">
              {METRIC_TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setMetric(tab.key)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    metric === tab.key
                      ? 'bg-accent-cyan text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          {leaderboardLoading ? (
            <div className="text-center py-6 text-slate-400 text-sm">Loading rankings...</div>
          ) : leaderboard.length === 0 ? (
            <p className="text-slate-400 text-sm">No data yet — be the first on the board!</p>
          ) : (
            <ol className="space-y-2">
              {leaderboard.map((entry) => (
                <li
                  key={entry.username}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 border ${
                    entry.rank <= 3 ? 'border-amber-500/30 bg-amber-500/5' : 'border-slate-800 bg-slate-800/40'
                  }`}
                >
                  <span className="w-8 text-center text-lg">
                    {RANK_ICONS[entry.rank - 1] || <span className="text-slate-500 text-sm">{entry.rank}</span>}
                  </span>
                  <Link
                    href={`/u/${encodeURIComponent(entry.username)}`}
                    className="flex-1 text-sm font-medium text-white hover:text-accent-cyan transition-colors"
                  >
                    {entry.username}
                    {entry.isAdmin && (
                      <span className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                        ADMIN
                      </span>
                    )}
                  </Link>
                  <span className="text-sm font-bold text-accent-cyan">
                    {entry.value}
                    <span className="ml-1 text-xs text-slate-400 font-normal">{activeMetric.unit}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Activity feed */}
        <div className="bg-panel rounded-lg p-6 shadow-lg mb-8">
          <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
          {activityLoading ? (
            <div className="text-center py-6 text-slate-400 text-sm">Loading activity...</div>
          ) : activity.length === 0 ? (
            <p className="text-slate-400 text-sm">Nothing logged yet — go fly something!</p>
          ) : (
            <ul className="space-y-2">
              {activity.map((item, index) => (
                <li key={`${item.type}-${item.username}-${item.createdAt}-${index}`} className="flex items-center gap-3 text-sm">
                  <span className="text-lg">{ACTIVITY_ICONS[item.type]}</span>
                  <span className="text-slate-300">
                    <Link
                      href={`/u/${encodeURIComponent(item.username)}`}
                      className="font-medium text-white hover:text-accent-cyan transition-colors"
                    >
                      {item.username}
                    </Link>{' '}
                    {item.aircraftSlug ? (
                      <Link href={`/fleet/${item.aircraftSlug}`} className="hover:text-accent-cyan transition-colors">
                        {item.text}
                      </Link>
                    ) : (
                      item.text
                    )}
                  </span>
                  <span className="ml-auto text-xs text-slate-500 whitespace-nowrap">{timeAgo(item.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Member directory */}
        <h2 className="text-lg font-semibold mb-4">Members</h2>
        {isLoading ? (
          <div className="text-center py-16 text-slate-400">Loading members...</div>
        ) : members.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-5xl mb-4">🧑‍✈️</p>
            <p className="text-slate-400">
              {query ? `No members match “${query}”.` : 'No members yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((member) => (
              <Link
                key={member.username}
                href={`/u/${encodeURIComponent(member.username)}`}
                className="group bg-panel rounded-lg p-5 border border-slate-700 hover:border-accent-cyan transition-colors shadow-lg"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold text-white group-hover:text-accent-cyan transition-colors">
                      {member.username}
                    </span>
                    {member.isAdmin && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                        ADMIN
                      </span>
                    )}
                  </div>
                  {member.latestBadge && (
                    <span
                      title={member.latestBadge.name}
                      className="text-xl"
                      aria-label={`Latest badge: ${member.latestBadge.name}`}
                    >
                      {member.latestBadge.icon}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div className="text-sm font-bold text-accent-cyan">
                      {member.totalFlightHours}
                    </div>
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Hours
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-accent-cyan">
                      {member.favoritesCount}
                    </div>
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Hangar
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-accent-cyan">
                      {member.reviewsCount}
                    </div>
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Reviews
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-accent-cyan">
                      {member.badgesEarned}
                    </div>
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Badges
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-500 mt-3">
                  Joined {new Date(member.joinedAt).toLocaleDateString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
