import { customAlphabet } from 'nanoid';

const suffix = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 10);

export const generateRawLotTraceId = (): string => {
  const y = new Date().getFullYear();
  return `TRACE-RML-IND-${y}-${suffix()}`;
};

export const generateProductionBatchTraceId = (): string => {
  const y = new Date().getFullYear();
  return `TRACE-PB-IND-${y}-${suffix()}`;
};

export const generateProductTraceId = (): string => {
  const y = new Date().getFullYear();
  return `TRACE-PRD-IND-${y}-${suffix()}`;
};

export const generateLotNumber = (prefix: string): string => {
  return `${prefix}-${suffix()}`;
};

export const generateShipmentCode = (): string => {
  return `SHP-${Date.now().toString(36).toUpperCase()}-${suffix()}`;
};
