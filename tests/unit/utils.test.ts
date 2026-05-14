import { hashPassword, comparePassword } from '../../src/utils/hash';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '../../src/utils/jwt';
import { generateUniqueProductId } from '../../src/utils/uniqueId';
import { getPagination, createPaginatedResponse } from '../../src/utils/paginate';

describe('Hash Utilities', () => {
  describe('hashPassword', () => {
    it('should hash a password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe('comparePassword', () => {
    it('should return true for correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      const result = await comparePassword(password, hash);

      expect(result).toBe(true);
    });

    it('should return false for incorrect password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      const result = await comparePassword('WrongPassword', hash);

      expect(result).toBe(false);
    });
  });
});

describe('JWT Utilities', () => {
  const testPayload = {
    sub: 'test-user-id',
    entityType: 'PRODUCER' as const,
  };

  describe('signAccessToken', () => {
    it('should create a valid JWT token', () => {
      const token = signAccessToken(testPayload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid access token', () => {
      const token = signAccessToken(testPayload);
      const decoded = verifyAccessToken(token);

      expect(decoded.sub).toBe(testPayload.sub);
      expect(decoded.entityType).toBe(testPayload.entityType);
    });

    it('should throw error for invalid token', () => {
      expect(() => verifyAccessToken('invalid.token.here')).toThrow();
    });
  });

  describe('signRefreshToken', () => {
    it('should create a valid refresh token', () => {
      const token = signRefreshToken(testPayload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify a valid refresh token', () => {
      const token = signRefreshToken(testPayload);
      const decoded = verifyRefreshToken(token);

      expect(decoded.sub).toBe(testPayload.sub);
      expect(decoded.entityType).toBe(testPayload.entityType);
    });
  });
});

describe('Unique ID Utilities', () => {
  describe('generateUniqueProductId', () => {
    it('should generate a unique product ID', () => {
      const id = generateUniqueProductId();

      expect(id).toBeDefined();
      expect(id).toMatch(/^TRK-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    });

    it('should generate different IDs on multiple calls', () => {
      const id1 = generateUniqueProductId();
      const id2 = generateUniqueProductId();

      expect(id1).not.toBe(id2);
    });

    it('should include current year', () => {
      const id = generateUniqueProductId();
      const year = new Date().getFullYear();

      expect(id).toContain(`TRK-${year}-`);
    });
  });
});

describe('Pagination Utilities', () => {
  describe('getPagination', () => {
    it('should return correct pagination for page 1', () => {
      const result = getPagination({ page: 1, limit: 10 });

      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.skip).toBe(0);
      expect(result.take).toBe(10);
    });

    it('should return correct pagination for page 2', () => {
      const result = getPagination({ page: 2, limit: 10 });

      expect(result.page).toBe(2);
      expect(result.skip).toBe(10);
      expect(result.take).toBe(10);
    });

    it('should use default values when not provided', () => {
      const result = getPagination({});

      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.skip).toBe(0);
    });

    it('should limit max items per page to 100', () => {
      const result = getPagination({ limit: 500 });

      expect(result.limit).toBe(100);
      expect(result.take).toBe(100);
    });

    it('should enforce minimum page of 1', () => {
      const result = getPagination({ page: -5 });

      expect(result.page).toBe(1);
    });
  });

  describe('createPaginatedResponse', () => {
    it('should create correct paginated response', () => {
      const data = [1, 2, 3, 4, 5];
      const total = 25;
      const page = 1;
      const limit = 5;

      const result = createPaginatedResponse(data, total, page, limit);

      expect(result.data).toEqual(data);
      expect(result.pagination.total).toBe(25);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(5);
      expect(result.pagination.totalPages).toBe(5);
      expect(result.pagination.hasNext).toBe(true);
      expect(result.pagination.hasPrev).toBe(false);
    });

    it('should correctly calculate hasNext and hasPrev', () => {
      const data = [1, 2, 3];
      const result = createPaginatedResponse(data, 15, 2, 5);

      expect(result.pagination.hasNext).toBe(true);
      expect(result.pagination.hasPrev).toBe(true);
    });

    it('should handle last page correctly', () => {
      const data = [1, 2, 3];
      const result = createPaginatedResponse(data, 13, 3, 5);

      expect(result.pagination.hasNext).toBe(false);
      expect(result.pagination.hasPrev).toBe(true);
    });
  });
});
