'use client';

import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/lib/toast';

interface AdminBadge {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  tier: string;
  holdersCount: number;
}

interface UserBadgeState extends AdminBadge {
  earned: boolean;
  earnedAt: string | null;
}

interface SearchUser {
  id: string;
  username: string;
  email: string;
  isAdmin: boolean;
}

const TIER_STYLES: Record<string, string> = {
  BRONZE: 'border-amber-700/60 bg-amber-900/20 text-amber-300',
  SILVER: 'border-slate-300/50 bg-slate-400/20 text-slate-200',
  GOLD: 'border-yellow-400/60 bg-yellow-500/20 text-yellow-300',
};

export function BadgesTab() {
  const [badges, setBadges] = useState<AdminBadge[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<SearchUser | null>(null);
  const [userBadges, setUserBadges] = useState<UserBadgeState[]>([]);
  const [userBadgesLoading, setUserBadgesLoading] = useState(false);
  const { showToast } = useToast();

  const fetchBadges = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/badges');
      if (response.ok) {
        const data = await response.json();
        setBadges(data.badges || []);
      }
    } catch {
      showToast('Failed to load badges', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  const handleSearch = async (value: string) => {
    setSearchQuery(value);
    if (!value.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const response = await fetch(`/api/admin/users?query=${encodeURIComponent(value.trim())}`);
      if (response.ok) {
        const data = await response.json();
        setSearchResults((data.users || []).slice(0, 8));
      }
    } catch {
      showToast('Failed to search users', 'error');
    }
  };

  const selectUser = async (user: SearchUser) => {
    setSelectedUser(user);
    setUserBadgesLoading(true);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/badges`);
      if (response.ok) {
        const data = await response.json();
        setUserBadges(data.badges || []);
      }
    } catch {
      showToast('Failed to load user badges', 'error');
    } finally {
      setUserBadgesLoading(false);
    }
  };

  const handleGrant = async (badge: UserBadgeState) => {
    if (!selectedUser) return;
    try {
      const response = await fetch(`/api/admin/users/${selectedUser.id}/badges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badgeKey: badge.key }),
      });
      if (response.ok) {
        setUserBadges(
          userBadges.map((b) =>
            b.key === badge.key ? { ...b, earned: true, earnedAt: new Date().toISOString() } : b
          )
        );
        setBadges(
          badges.map((b) =>
            b.key === badge.key && !badge.earned ? { ...b, holdersCount: b.holdersCount + 1 } : b
          )
        );
        showToast(`${badge.icon} Granted "${badge.name}" to ${selectedUser.username}`, 'success');
      } else {
        const error = await response.json();
        showToast(error.error?.message || 'Failed to grant badge', 'error');
      }
    } catch {
      showToast('Failed to grant badge', 'error');
    }
  };

  const handleRevoke = async (badge: UserBadgeState) => {
    if (!selectedUser) return;
    try {
      const response = await fetch(`/api/admin/users/${selectedUser.id}/badges`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badgeKey: badge.key }),
      });
      if (response.ok) {
        setUserBadges(
          userBadges.map((b) =>
            b.key === badge.key ? { ...b, earned: false, earnedAt: null } : b
          )
        );
        setBadges(
          badges.map((b) =>
            b.key === badge.key && badge.earned ? { ...b, holdersCount: Math.max(0, b.holdersCount - 1) } : b
          )
        );
        showToast(`Revoked "${badge.name}" from ${selectedUser.username}`, 'success');
      } else {
        const error = await response.json();
        showToast(error.error?.message || 'Failed to revoke badge', 'error');
      }
    } catch {
      showToast('Failed to revoke badge', 'error');
    }
  };

  if (isLoading) {
    return <div className="text-center py-8 text-slate-400">Loading badges...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Rarity overview */}
      <div className="bg-panel rounded-lg p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-1">Badge Rarity</h2>
        <p className="text-sm text-slate-400 mb-4">
          How many members hold each badge.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.key}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 border ${
                TIER_STYLES[badge.tier] || TIER_STYLES.BRONZE
              }`}
            >
              <span className="text-2xl">{badge.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white truncate">{badge.name}</div>
                <div className="text-xs text-slate-400 truncate">{badge.description}</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-white">{badge.holdersCount}</div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wide">holders</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grant / revoke */}
      <div className="bg-panel rounded-lg p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-1">Grant / Revoke Badges</h2>
        <p className="text-sm text-slate-400 mb-4">
          Search for a member, then manage their badges. Note: revoked badges can be
          re-earned automatically if the member still meets the criteria.
        </p>

        <input
          type="search"
          value={searchQuery}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder="Search members by username or email..."
          className="w-full sm:w-96 px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent"
          aria-label="Search users to manage badges"
        />

        {searchQuery.trim() && (
          <div className="mt-3 flex flex-wrap gap-2">
            {searchResults.length === 0 ? (
              <span className="text-sm text-slate-500">No matching members.</span>
            ) : (
              searchResults.map((user) => (
                <button
                  key={user.id}
                  onClick={() => selectUser(user)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                    selectedUser?.id === user.id
                      ? 'border-accent-cyan bg-cyan-500/20 text-white'
                      : 'border-slate-700 bg-slate-800/50 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {user.username}
                  {user.isAdmin && <span className="ml-1.5 text-[10px] text-cyan-400">ADMIN</span>}
                </button>
              ))
            )}
          </div>
        )}

        {selectedUser && (
          <div className="mt-5 border-t border-slate-700 pt-5">
            <div className="mb-4 text-sm text-slate-300">
              Badges for <span className="font-semibold text-white">{selectedUser.username}</span>{' '}
              ({userBadges.filter((b) => b.earned).length}/{userBadges.length} earned)
            </div>
            {userBadgesLoading ? (
              <div className="text-sm text-slate-400">Loading...</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {userBadges.map((badge) => (
                  <div
                    key={badge.key}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 border ${
                      badge.earned ? TIER_STYLES[badge.tier] || TIER_STYLES.BRONZE : 'border-slate-800 bg-slate-900/50 opacity-60'
                    }`}
                  >
                    <span className={`text-2xl ${badge.earned ? '' : 'grayscale'}`}>{badge.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">{badge.name}</div>
                      <div className="text-xs text-slate-400">
                        {badge.earned && badge.earnedAt
                          ? `Earned ${new Date(badge.earnedAt).toLocaleDateString()}`
                          : 'Locked'}
                      </div>
                    </div>
                    <button
                      onClick={() => (badge.earned ? handleRevoke(badge) : handleGrant(badge))}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-cyan ${
                        badge.earned
                          ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                          : 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30'
                      }`}
                    >
                      {badge.earned ? 'Revoke' : 'Grant'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
