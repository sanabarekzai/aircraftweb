import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { internalError } from '@/lib/api-helpers';

// GET /api/activity?limit=15 - Recent public activity feed.
// Merges published reviews, badge grants, flight logs and new members into a
// single chronological feed. Only public-safe fields are exposed (no notes,
// no emails, no hidden reviews).
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '15', 10) || 15, 1), 50);

    const [reviews, badgeGrants, flightLogs, newMembers] = await Promise.all([
      prisma.review.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          createdAt: true,
          user: { select: { username: true } },
          aircraft: { select: { slug: true, name: true } },
        },
      }),
      prisma.userBadge.findMany({
        orderBy: { earnedAt: 'desc' },
        take: limit,
        select: {
          earnedAt: true,
          user: { select: { username: true } },
          badge: { select: { name: true, icon: true } },
        },
      }),
      prisma.flightLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          createdAt: true,
          durationHours: true,
          user: { select: { username: true } },
          aircraft: { select: { slug: true, name: true } },
        },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: Math.min(limit, 5),
        select: { createdAt: true, username: true },
      }),
    ]);

    type ActivityItem = {
      type: 'review' | 'badge' | 'log' | 'member';
      createdAt: string;
      username: string;
      text: string;
      aircraftSlug?: string;
    };

    const feed: ActivityItem[] = [
      ...reviews.map((review) => ({
        type: 'review' as const,
        createdAt: review.createdAt.toISOString(),
        username: review.user.username,
        text: `reviewed ${review.aircraft.name}`,
        aircraftSlug: review.aircraft.slug,
      })),
      ...badgeGrants.map((grant) => ({
        type: 'badge' as const,
        createdAt: grant.earnedAt.toISOString(),
        username: grant.user.username,
        text: `earned the ${grant.badge.name} badge ${grant.badge.icon}`,
      })),
      ...flightLogs.map((log) => ({
        type: 'log' as const,
        createdAt: log.createdAt.toISOString(),
        username: log.user.username,
        text: `logged ${log.durationHours}h in ${log.aircraft.name}`,
        aircraftSlug: log.aircraft.slug,
      })),
      ...newMembers.map((member) => ({
        type: 'member' as const,
        createdAt: member.createdAt.toISOString(),
        username: member.username,
        text: 'joined Phantom Aero',
      })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);

    return NextResponse.json({ activity: feed });
  } catch (error) {
    console.error('Activity feed fetch error:', error);
    return internalError('Failed to fetch activity');
  }
}

export const dynamic = 'force-dynamic';
