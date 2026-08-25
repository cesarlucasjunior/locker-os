import { Prisma } from '@prisma/client';

/** True se o erro for uma violação de constraint única (Postgres/Prisma P2002). */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
