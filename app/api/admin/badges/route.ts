import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSessionOr403, internalError } from '@/lib/api-helpers';

// GET /api/admin/badges - All badge definitions with holder counts (rarity).
export async function GET() {
  const sessionOr403 = await getAdminSessionOr403();
  if (sessionOr403 instanceof Response) return sessionOr403;

  try {
    const badges = await prisma.badge.findMany({
      orderBy: [{ tier: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        key: true,
        name: true,
        description: true,
        icon: true,
        tier: true,
        _count: { select: { earnedBy: true } },
      },
    });

    return NextResponse.json({
      badges: badges.map((badge) => ({
        id: badge.id,
        key: badge.key,
        name: badge.name,
        description: badge.description,
        icon: badge.icon,
        tier: badge.tier,
        holdersCount: badge._count.earnedBy,
      })),
    });
  } catch (error) {
    console.error('Admin badges fetch error:', error);
    return internalError('Failed to fetch badges');
  }
}
