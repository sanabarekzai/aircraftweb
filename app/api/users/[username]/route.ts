import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { internalError, notFoundResponse } from '@/lib/api-helpers';

// GET /api/users/[username] - Public profile ("hangar") data for a member.
// No authentication required; only public-safe fields are exposed (no email).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        isAdmin: true,
        createdAt: true,
      },
    });

    if (!user) {
      return notFoundResponse('Member');
    }

    const [
      flightLogsResult,
      favoritesCount,
      ratingsCount,
      publishedReviewsCount,
      allBadges,
      earnedBadges,
      hangar,
      recentReviews,
    ] = await Promise.all([
      prisma.flightLog.aggregate({
        where: { userId: user.id },
        _count: { _all: true },
        _sum: { durationHours: true },
      }),
      prisma.favorite.count({ where: { userId: user.id } }),
      prisma.rating.count({ where: { userId: user.id } }),
      prisma.review.count({ where: { userId: user.id, status: 'PUBLISHED' } }),
      prisma.badge.findMany({
        orderBy: [{ tier: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { earnedBy: true } } },
      }),
      prisma.userBadge.findMany({
        where: { userId: user.id },
        select: { badgeId: true, earnedAt: true },
        orderBy: { earnedAt: 'desc' },
      }),
      prisma.favorite.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        select: {
          aircraft: {
            select: {
              slug: true,
              name: true,
              category: true,
              era: true,
              images: { take: 1, select: { url: true, caption: true } },
            },
          },
        },
      }),
      prisma.review.findMany({
        where: { userId: user.id, status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          content: true,
          createdAt: true,
          aircraft: { select: { slug: true, name: true } },
        },
      }),
    ]);

    return NextResponse.json({
      profile: {
        username: user.username,
        isAdmin: user.isAdmin,
        joinedAt: user.createdAt.toISOString(),
        stats: {
          totalFlightHours: flightLogsResult._sum.durationHours || 0,
          flightLogsCount: flightLogsResult._count._all || 0,
          favoriteAircraftCount: favoritesCount,
          ratingsCount,
          reviewsCount: publishedReviewsCount,
          badgesEarned: earnedBadges.length,
          badgesTotal: allBadges.length,
        },
      },
      // Only earned badges are shown publicly, most recent first.
      badges: earnedBadges
        .map((eb) => {
          const badge = allBadges.find((b) => b.id === eb.badgeId);
          if (!badge) return null;
          return {
            key: badge.key,
            name: badge.name,
            icon: badge.icon,
            tier: badge.tier,
            holdersCount: badge._count.earnedBy,
            earnedAt: eb.earnedAt.toISOString(),
          };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null),
      hangar: hangar.map((favorite) => ({
        slug: favorite.aircraft.slug,
        name: favorite.aircraft.name,
        category: favorite.aircraft.category,
        era: favorite.aircraft.era,
        image: favorite.aircraft.images[0]?.url ?? null,
      })),
      reviews: recentReviews.map((review) => ({
        id: review.id,
        content: review.content,
        createdAt: review.createdAt.toISOString(),
        aircraft: review.aircraft,
      })),
    });
  } catch (error) {
    console.error('Public profile fetch error:', error);
    return internalError('Failed to fetch profile');
  }
}
