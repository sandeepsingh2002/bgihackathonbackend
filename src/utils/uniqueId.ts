import { customAlphabet } from 'nanoid';

// Use uppercase alphanumeric characters (no confusing chars like 0, O, I, 1)
const nanoid = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 8);

export const generateUniqueProductId = (): string => {
  const year = new Date().getFullYear();
  const randomPart = nanoid();
  return `TRK-${year}-${randomPart}`;
};
