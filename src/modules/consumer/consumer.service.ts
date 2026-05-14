import prisma from '../../config/db';
import { hashPassword, comparePassword } from '../../utils/hash';
import { signAccessToken, signRefreshToken, verifyRefreshToken, getRefreshTokenExpiry } from '../../utils/jwt';

export interface RegisterConsumerDto {
  email: string;
  password: string;
}

export interface LoginConsumerDto {
  email: string;
  password: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface ConsumerProfileDto {
  fullName: string;
  phone?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface UpdateConsumerProfileDto {
  fullName?: string;
  phone?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export class ConsumerService {
  async register(data: RegisterConsumerDto) {
    // Check if consumer already exists
    const existingConsumer = await prisma.consumer.findUnique({
      where: { email: data.email },
    });

    if (existingConsumer) {
      throw new Error('Consumer already exists with this email');
    }

    // Hash password
    const passwordHash = await hashPassword(data.password);

    // Create consumer
    const consumer = await prisma.consumer.create({
      data: {
        email: data.email,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
      },
    });

    // Generate tokens
    const accessToken = signAccessToken({
      sub: consumer.id,
      entityType: 'CONSUMER',
    });

    const refreshToken = signRefreshToken({
      sub: consumer.id,
      entityType: 'CONSUMER',
    });

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: consumer.id,
        entityType: 'CONSUMER',
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      consumer,
      accessToken,
      refreshToken,
    };
  }

  async login(data: LoginConsumerDto) {
    // Find consumer
    const consumer = await prisma.consumer.findUnique({
      where: { email: data.email },
    });

    if (!consumer) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    const isValidPassword = await comparePassword(data.password, consumer.passwordHash);

    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    // Generate tokens
    const accessToken = signAccessToken({
      sub: consumer.id,
      entityType: 'CONSUMER',
    });

    const refreshToken = signRefreshToken({
      sub: consumer.id,
      entityType: 'CONSUMER',
    });

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: consumer.id,
        entityType: 'CONSUMER',
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      consumer: {
        id: consumer.id,
        email: consumer.email,
        createdAt: consumer.createdAt,
      },
      accessToken,
      refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    // Verify refresh token
    const payload = verifyRefreshToken(refreshToken);

    // Check if token exists in database and is valid
    const storedToken = await prisma.refreshToken.findFirst({
      where: {
        token: refreshToken,
        entityId: payload.sub,
        entityType: 'CONSUMER',
        expiresAt: { gte: new Date() },
        revoked: false,
      },
    });

    if (!storedToken) {
      throw new Error('Invalid or expired refresh token');
    }

    // Verify consumer still exists
    const consumer = await prisma.consumer.findUnique({
      where: { id: payload.sub },
    });

    if (!consumer) {
      throw new Error('Consumer not found');
    }

    // Generate new access token
    const accessToken = signAccessToken({
      sub: consumer.id,
      entityType: 'CONSUMER',
    });

    return { accessToken };
  }

  async logout(consumerId: string, refreshToken?: string) {
    if (refreshToken) {
      // Revoke specific refresh token
      await prisma.refreshToken.updateMany({
        where: {
          token: refreshToken,
          entityId: consumerId,
          entityType: 'CONSUMER',
        },
        data: {
          revoked: true,
        },
      });
    } else {
      // Revoke all refresh tokens for this consumer
      await prisma.refreshToken.updateMany({
        where: {
          entityId: consumerId,
          entityType: 'CONSUMER',
          revoked: false,
        },
        data: {
          revoked: true,
        },
      });
    }

    return { message: 'Logged out successfully' };
  }

  async getMe(consumerId: string) {
    const consumer = await prisma.consumer.findUnique({
      where: { id: consumerId },
      select: {
        id: true,
        email: true,
        createdAt: true,
        updatedAt: true,
        profile: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            city: true,
            state: true,
            pincode: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!consumer) {
      throw new Error('Consumer not found');
    }

    return consumer;
  }

  async changePassword(consumerId: string, data: ChangePasswordDto) {
    // Get consumer
    const consumer = await prisma.consumer.findUnique({
      where: { id: consumerId },
    });

    if (!consumer) {
      throw new Error('Consumer not found');
    }

    // Verify current password
    const isValidPassword = await comparePassword(data.currentPassword, consumer.passwordHash);

    if (!isValidPassword) {
      throw new Error('Current password is incorrect');
    }

    // Hash new password
    const newPasswordHash = await hashPassword(data.newPassword);

    // Update password
    await prisma.consumer.update({
      where: { id: consumerId },
      data: { passwordHash: newPasswordHash },
    });

    // Revoke all refresh tokens to force re-login
    await prisma.refreshToken.updateMany({
      where: {
        entityId: consumerId,
        entityType: 'CONSUMER',
        revoked: false,
      },
      data: {
        revoked: true,
      },
    });

    return { message: 'Password changed successfully' };
  }

  async createProfile(consumerId: string, data: ConsumerProfileDto) {
    // Check if profile already exists
    const existingProfile = await prisma.consumerProfile.findUnique({
      where: { consumerId },
    });

    if (existingProfile) {
      throw new Error('Profile already exists');
    }

    // Create profile
    const profile = await prisma.consumerProfile.create({
      data: {
        consumerId,
        fullName: data.fullName,
        phone: data.phone,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
      },
    });

    return profile;
  }

  async getProfile(consumerId: string) {
    const profile = await prisma.consumerProfile.findUnique({
      where: { consumerId },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    return profile;
  }

  async updateProfile(consumerId: string, data: UpdateConsumerProfileDto) {
    // Check if profile exists
    const existingProfile = await prisma.consumerProfile.findUnique({
      where: { consumerId },
    });

    if (!existingProfile) {
      throw new Error('Profile not found');
    }

    // Update profile
    const profile = await prisma.consumerProfile.update({
      where: { consumerId },
      data: {
        fullName: data.fullName,
        phone: data.phone,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
      },
    });

    return profile;
  }

  async getScanHistory(consumerId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [scans, total] = await Promise.all([
      prisma.scanLog.findMany({
        where: { consumerId },
        include: {
          product: {
            select: {
              id: true,
              batchNumber: true,
              name: true,
              category: true,
              qrCodeUrl: true,
            },
          },
        },
        orderBy: { scannedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.scanLog.count({
        where: { consumerId },
      }),
    ]);

    return {
      scans,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const consumerService = new ConsumerService();
