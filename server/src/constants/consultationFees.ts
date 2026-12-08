export const CONSULTATION_PLATFORM_FEE_PERCENT = 3.9;
export const LEGACY_CONSULTATION_PAYOUT_FEE_PERCENT = 5;

export function calculateConsultationPlatformFee(consultationFee: number, percent = CONSULTATION_PLATFORM_FEE_PERCENT): number {
  return Math.round(consultationFee * percent) / 100;
}
