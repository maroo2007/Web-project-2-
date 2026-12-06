import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export interface UserDto {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  museums: { id: string; name: string; slug: string }[];
}

export const userSelect = {
  id: true,
  displayName: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  curatedMuseums: {
    select: { museum: { select: { id: true, name: true, slug: true } } },
    orderBy: { museum: { name: 'asc' } },
  },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** The user object every auth and admin endpoint returns. museums is only filled for curators. */
export function toUserDto(u: UserRow): UserDto {
  return {
    id: u.id,
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt,
    museums: u.role === 'CURATOR' ? u.curatedMuseums.map((c) => c.museum) : [],
  };
}

export async function getUserDto(id: string): Promise<UserDto | null> {
  const u = await prisma.user.findUnique({ where: { id }, select: userSelect });
  return u ? toUserDto(u) : null;
}
