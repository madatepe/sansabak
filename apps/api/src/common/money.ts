import { Decimal } from '@prisma/client/runtime/library';

export function money(value: Decimal | number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
