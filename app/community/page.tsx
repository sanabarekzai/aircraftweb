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

export default function CommunityPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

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

  return (
    <main className="min-h-screen bg-slate-900 text-slate-100 p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Community</h1>
            <p className="text-slate-400 mt-1">
              Meet the aviators of Phantom Aero — browse hangars, badges, and reviews.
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
