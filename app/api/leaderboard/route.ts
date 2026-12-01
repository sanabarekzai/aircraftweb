import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { internalError } from '@/lib/api-helpers';

// GET /api/leaderboard?metric=hours|badges|reviews|hangar&limit=10
// Public rankings across all members. Only public-safe aggregates exposed.
const METRICS = ['hours', 'badges', 'reviews', 'hangar'] as const;
type Metric = (typeof METRICS)[number];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const metricParam = searchParams.get('metric') || 'hours';
    if (!METRICS.includes(metricParam as Metric)) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: `metric must be one of: ${METRICS.join(', ')}` } },
        { status: 400 }
      );
    }
    const metric = metricParam as Metric;
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '10', 10) || 10, 1), 50);

    let groups: { userId: string; value: number }[];
    if (metric === 'hours') {
      const rows = await prisma.flightLog.groupBy({
        by: ['userId'],
        _sum: { durationHours: true },
        orderBy: { _sum: { durationHours: 'desc' } },
        take: limit,
      });
      groups = rows.map((row) => ({ userId: row.userId, value: row._sum.durationHours || 0 }));
    } else if (metric === 'badges') {
      const rows = await prisma.userBadge.groupBy({
        by: ['userId'],
        _count: { _all: true },
        orderBy: { _count: { userId: 'desc' } },
        take: limit,
      });
      groups = rows.map((row) => ({ userId: row.userId, value: row._count._all }));
    } else if (metric === 'reviews') {
      const rows = await prisma.review.groupBy({
        by: ['userId'],
        where: { status: 'PUBLISHED' },
        _count: { _all: true },
        orderBy: { _count: { userId: 'desc' } },
        take: limit,
      });
      groups = rows.map((row) => ({ userId: row.userId, value: row._count._all }));
    } else {
      const rows = await prisma.favorite.groupBy({
        by: ['userId'],
        _count: { _all: true },
        orderBy: { _count: { userId: 'desc' } },
        take: limit,
      });
      groups = rows.map((row) => ({ userId: row.userId, value: row._count._all }));
    }

    const users = await prisma.user.findMany({
      where: { id: { in: groups.map((g) => g.userId) } },
      select: { id: true, username: true, isAdmin: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const entries = groups
      .map((g) => {
        const user = userMap.get(g.userId);
        if (!user) return null;
        return {
          rank: 0,
          username: user.username,
          isAdmin: user.isAdmin,
          value: g.value,
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null)
      // Defensive re-sort: groupBy ordering of aggregated fields is DB-dependent.
      .sort((a, b) => b.value - a.value)
      .slice(0, limit);

    entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return NextResponse.json({ metric, entries });
  } catch (error) {
    console.error('Leaderboard fetch error:', error);
    return internalError('Failed to fetch leaderboard');
  }
}

export const dynamic = 'force-dynamic';
