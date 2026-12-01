'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

interface PublicProfile {
  username: string;
  isAdmin: boolean;
  joinedAt: string;
  stats: {
    totalFlightHours: number;
    flightLogsCount: number;
    favoriteAircraftCount: number;
    ratingsCount: number;
    reviewsCount: number;
    badgesEarned: number;
    badgesTotal: number;
  };
}

interface EarnedBadge {
  key: string;
  name: string;
  icon: string;
  tier: string;
  holdersCount: number;
  earnedAt: string;
}

interface HangarAircraft {
  slug: string;
  name: string;
  category: string;
  era: string;
  image: string | null;
}

interface PublicReview {
  id: string;
  content: string;
  createdAt: string;
  aircraft: { slug: string; name: string };
}

const TIER_STYLES: Record<string, string> = {
  BRONZE: 'border-amber-700/60 bg-amber-900/20',
  SILVER: 'border-slate-300/50 bg-slate-400/20',
  GOLD: 'border-yellow-400/60 bg-yellow-500/20',
};

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [badges, setBadges] = useState<EarnedBadge[]>([]);
  const [hangar, setHangar] = useState<HangarAircraft[]>([]);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [status, setStatus] = useState<'loading' | 'found' | 'notfound'>('loading');

  useEffect(() => {
    let cancelled = false;
    const fetchProfile = async () => {
      setStatus('loading');
      try {
        const response = await fetch(`/api/users/${encodeURIComponent(username)}`);
        if (response.status === 404) {
          if (!cancelled) setStatus('notfound');
          return;
        }
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        if (cancelled) return;
        setProfile(data.profile);
        setBadges(data.badges || []);
        setHangar(data.hangar || []);
        setReviews(data.reviews || []);
        setStatus('found');
      } catch {
        if (!cancelled) setStatus('notfound');
      }
    };
    fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-slate-900 text-slate-100 p-8">
        <div className="max-w-4xl mx-auto text-center py-16">Loading profile...</div>
      </main>
    );
  }

  if (status === 'notfound' || !profile) {
    return (
      <main className="min-h-screen bg-slate-900 text-slate-100 p-8">
        <div className="max-w-4xl mx-auto text-center py-16">
          <p className="text-5xl mb-4">🛩️</p>
          <h1 className="text-2xl font-bold mb-2">Member not found</h1>
          <p className="text-slate-400 mb-6">
            No aviator goes by &ldquo;{username}&rdquo; in this squadron.
          </p>
          <Link
            href="/community"
            className="inline-flex items-center px-4 py-2 bg-accent-cyan text-white font-medium rounded-lg hover:bg-cyan-600 transition-colors"
          >
            Browse the Community
          </Link>
        </div>
      </main>
    );
  }

  const isOwnProfile = authUser?.username === profile.username;

  const stats = [
    { label: 'Flight Hours', value: profile.stats.totalFlightHours },
    { label: 'Flight Logs', value: profile.stats.flightLogsCount },
    { label: 'Hangar Size', value: profile.stats.favoriteAircraftCount },
    { label: 'Reviews', value: profile.stats.reviewsCount },
    { label: 'Ratings', value: profile.stats.ratingsCount },
    { label: 'Badges', value: `${profile.stats.badgesEarned}/${profile.stats.badgesTotal}` },
  ];

  return (
    <main className="min-h-screen bg-slate-900 text-slate-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-panel rounded-lg p-8 shadow-lg mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold text-white">{profile.username}</h1>
                {profile.isAdmin && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="text-slate-400 mt-1">
                Member since {new Date(profile.joinedAt).toLocaleDateString()}
              </p>
            </div>
            {isOwnProfile && (
              <Link
                href="/profile"
                className="inline-flex items-center px-4 py-2 border border-slate-600 text-slate-200 font-medium rounded-lg hover:bg-slate-800 transition-colors"
              >
                My Account
              </Link>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 mt-6">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-slate-800/50 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-accent-cyan">{stat.value}</div>
                <div className="text-xs text-slate-400 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Badges */}
        <div className="bg-panel rounded-lg p-8 shadow-lg mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Achievements</h2>
            <span className="text-sm text-slate-400">
              {profile.stats.badgesEarned} / {profile.stats.badgesTotal} earned
            </span>
          </div>
          {badges.length === 0 ? (
            <p className="text-slate-400 text-sm">
              No badges earned yet — reviews, ratings, favorites, flight logs and bookings
              all unlock achievements.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {badges.map((badge) => (
                <div
                  key={badge.key}
                  title={badge.name}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 border ${
                    TIER_STYLES[badge.tier] || TIER_STYLES.BRONZE
                  }`}
                >
                  <span className="text-2xl">{badge.icon}</span>
                  <div>
                    <div className="text-sm font-medium text-white">{badge.name}</div>
                    <div className="text-xs text-slate-400">
                      {new Date(badge.earnedAt).toLocaleDateString()}
                      {' · '}
                      Held by {badge.holdersCount}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hangar (favorites) */}
        <div className="bg-panel rounded-lg p-8 shadow-lg mb-8">
          <h2 className="text-lg font-semibold mb-4">The Hangar</h2>
          {hangar.length === 0 ? (
            <p className="text-slate-400 text-sm">No favorite aircraft yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {hangar.map((aircraft) => (
                <Link
                  key={aircraft.slug}
                  href={`/fleet/${aircraft.slug}`}
                  className="group bg-slate-800/50 rounded-lg overflow-hidden border border-slate-700 hover:border-accent-cyan transition-colors"
                >
                  {aircraft.image ? (
                    <Image
                      src={aircraft.image}
                      alt={aircraft.name}
                      width={400}
                      height={128}
                      unoptimized
                      className="w-full h-32 object-cover"
                    />
                  ) : (
                    <div className="w-full h-32 bg-slate-700/50 flex items-center justify-center text-3xl">
                      ✈️
                    </div>
                  )}
                  <div className="p-3">
                    <div className="text-sm font-medium text-white group-hover:text-accent-cyan transition-colors">
                      {aircraft.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {aircraft.category.replace(/_/g, ' ')}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent reviews */}
        <div className="bg-panel rounded-lg p-8 shadow-lg">
          <h2 className="text-lg font-semibold mb-4">Recent Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-slate-400 text-sm">No reviews published yet.</p>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="flex items-center justify-between mb-2">
                    <Link
                      href={`/fleet/${review.aircraft.slug}`}
                      className="text-sm font-medium text-accent-cyan hover:underline"
                    >
                      {review.aircraft.name}
                    </Link>
                    <span className="text-xs text-slate-500">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 whitespace-pre-line line-clamp-4">
                    {review.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
