import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSessionOr403, internalError, notFoundResponse, validationError } from '@/lib/api-helpers';

// GET /api/admin/users/[id]/badges - A user's badge state (all definitions + earned flags).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const sessionOr403 = await getAdminSessionOr403();
  if (sessionOr403 instanceof Response) return sessionOr403;

  try {
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true },
    });
    if (!user) return notFoundResponse('User');

    const [allBadges, earned] = await Promise.all([
      prisma.badge.findMany({ orderBy: [{ tier: 'asc' }, { name: 'asc' }] }),
      prisma.userBadge.findMany({
        where: { userId: id },
        select: { badgeId: true, earnedAt: true },
      }),
    ]);

    const earnedMap = new Map(earned.map((e) => [e.badgeId, e.earnedAt]));

    return NextResponse.json({
      user,
      badges: allBadges.map((badge) => ({
        id: badge.id,
        key: badge.key,
        name: badge.name,
        description: badge.description,
        icon: badge.icon,
        tier: badge.tier,
        earned: earnedMap.has(badge.id),
        earnedAt: earnedMap.get(badge.id)?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    console.error('Admin user badges fetch error:', error);
    return internalError('Failed to fetch user badges');
  }
}

// POST /api/admin/users/[id]/badges - Grant a badge. Body: { badgeKey }
// Idempotent: granting an already-held badge succeeds without duplicating.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const sessionOr403 = await getAdminSessionOr403();
  if (sessionOr403 instanceof Response) return sessionOr403;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const badgeKey = typeof body?.badgeKey === 'string' ? body.badgeKey : '';
    if (!badgeKey) {
      return validationError({ badgeKey: ['badgeKey is required'] });
    }

    const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!user) return notFoundResponse('User');

    const badge = await prisma.badge.findUnique({ where: { key: badgeKey } });
    if (!badge) return notFoundResponse('Badge');

    const existing = await prisma.userBadge.findUnique({
      where: { userId_badgeId: { userId: id, badgeId: badge.id } },
    });
    if (existing) {
      return NextResponse.json({ granted: false, message: 'Badge already held' });
    }

    await prisma.userBadge.create({ data: { userId: id, badgeId: badge.id } });
    return NextResponse.json({ granted: true, badge: { key: badge.key, name: badge.name, icon: badge.icon } });
  } catch (error) {
    console.error('Admin badge grant error:', error);
    return internalError('Failed to grant badge');
  }
}

// DELETE /api/admin/users/[id]/badges - Revoke a badge. Body: { badgeKey }
// Note: if the user still meets the badge's earn criteria, the next badge
// evaluation (triggered by any qualifying activity) will re-award it.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const sessionOr403 = await getAdminSessionOr403();
  if (sessionOr403 instanceof Response) return sessionOr403;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const badgeKey = typeof body?.badgeKey === 'string' ? body.badgeKey : '';
    if (!badgeKey) {
      return validationError({ badgeKey: ['badgeKey is required'] });
    }

    const badge = await prisma.badge.findUnique({ where: { key: badgeKey } });
    if (!badge) return notFoundResponse('Badge');

    const deleted = await prisma.userBadge.deleteMany({
      where: { userId: id, badgeId: badge.id },
    });

    return NextResponse.json({ revoked: deleted.count > 0 });
  } catch (error) {
    console.error('Admin badge revoke error:', error);
    return internalError('Failed to revoke badge');
  }
}
