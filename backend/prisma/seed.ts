import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@nucleo.dev';
  const superAdminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'dev-password-123';

  const existing = await prisma.user.findFirst({
    where: { tenantId: null, email: superAdminEmail },
  });

  if (!existing) {
    await prisma.user.create({
      data: {
        email: superAdminEmail,
        passwordHash: await hash(superAdminPassword, 12),
        role: 'SUPER_ADMIN',
      },
    });
  }

  console.log(`Seed ok. SUPER_ADMIN: ${superAdminEmail} / ${superAdminPassword}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
