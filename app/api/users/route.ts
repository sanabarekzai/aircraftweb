import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { internalError } from '@/lib/api-helpers';

// GET /api/users - Community member directory (public).
// Optional ?query= filters by username (case-insensitive contains).
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('query') || '').trim().slice(0, 100);

    const members = await prisma.user.findMany({
      where: query
        ? { username: { contains: query, mode: 'insensitive' } }
        : undefined,
      orderBy: { createdAt: 'asc' },
      take: 60,
      select: {
        username: true,
        isAdmin: true,
        createdAt: true,
        _count: {
          select: {
            flightLogs: true,
            favorites: true,
            reviews: true,
            badges: true,
          },
        },
        flightLogs: { select: { durationHours: true } },
        badges: {
          orderBy: { earnedAt: 'desc' },
          take: 1,
          select: {
            earnedAt: true,
            badge: { select: { name: true, icon: true, tier: true } },
          },
        },
      },
    });

    return NextResponse.json({
      members: members.map((member) => ({
        username: member.username,
        isAdmin: member.isAdmin,
        joinedAt: member.createdAt.toISOString(),
        flightLogsCount: member._count.flightLogs,
        favoritesCount: member._count.favorites,
        reviewsCount: member._count.reviews,
        badgesEarned: member._count.badges,
        totalFlightHours:
          member.flightLogs.reduce((sum, log) => sum + log.durationHours, 0),
        latestBadge: member.badges[0]
          ? {
              name: member.badges[0].badge.name,
              icon: member.badges[0].badge.icon,
              tier: member.badges[0].badge.tier,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error('Member directory fetch error:', error);
    return internalError('Failed to fetch members');
  }
}
