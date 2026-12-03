import type { Prisma } from '@prisma/client';

export const museumSelect = {
  id: true,
  name: true,
  slug: true,
  city: true,
  description: true,
  coverUrl: true,
  isActive: true,
  createdAt: true,
  _count: {
    select: {
      quests: { where: { status: 'PUBLISHED' } },
      artifacts: true,
    },
  },
} satisfies Prisma.MuseumSelect;

type MuseumRow = Prisma.MuseumGetPayload<{ select: typeof museumSelect }>;

/** Public museum shape: { id, name, slug, city, description, coverUrl, questCount, artifactCount, createdAt }. */
export function toMuseumDto(m: MuseumRow) {
  return {
    id: m.id,
    name: m.name,
    slug: m.slug,
    city: m.city,
    description: m.description,
    coverUrl: m.coverUrl,
    questCount: m._count.quests,
    artifactCount: m._count.artifacts,
    createdAt: m.createdAt,
  };
}
