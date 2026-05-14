import crypto from 'crypto';
import { env } from '../config/env';

const algo = 'sha256';

export const signQrPayload = (payload: Record<string, unknown>): string => {
  const body = JSON.stringify(payload);
  return crypto.createHmac(algo, env.QR_HMAC_SECRET).update(body).digest('hex');
};

export const verifyQrSignature = (
  payload: Record<string, unknown>,
  signature: string | null | undefined,
): boolean => {
  if (!signature) return false;
  const expected = signQrPayload(payload);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
};
