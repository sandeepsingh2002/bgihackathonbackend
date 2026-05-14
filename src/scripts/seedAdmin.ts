import prisma from '../config/db';
import { hashPassword } from '../utils/hash';

async function seedAdmin() {
  try {
    console.log('🌱 Seeding admin user...');

    const adminEmail = 'admin@traceability.com';
    const adminPassword = 'Admin@123456'; // Change this in production!

    // Check if admin already exists
    const existingAdmin = await prisma.admin.findUnique({
      where: { email: adminEmail },
    });

    if (existingAdmin) {
      console.log('ℹ️  Admin user already exists');
      return;
    }

    // Create admin user
    const passwordHash = await hashPassword(adminPassword);
    await prisma.admin.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: 'System Administrator',
        isSuperAdmin: true,
      },
    });

    console.log('✅ Admin user created successfully!');
    console.log('📧 Email:', adminEmail);
    console.log('🔑 Password:', adminPassword);
    console.log('⚠️  IMPORTANT: Change this password in production!');
  } catch (error) {
    console.error('❌ Error seeding admin:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin()
  .then(() => {
    console.log('✅ Seeding completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  });
