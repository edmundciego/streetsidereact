// Placeholder — real hook shipped with the Rental addon.
export type DepositClaimMethod = "wallet" | "offline";

export interface DepositClaimPayload {
  trip_id: number;
  method: DepositClaimMethod;
  offline_method_id?: number;
  offline_info?: Record<string, string>;
}

export interface DepositClaimResponse {
  message?: string;
  amount?: number;
  claimed_at?: string;
  processing_days?: number | null;
}

export default function useClaimDeposit() {
  return {
    mutate: (..._a: unknown[]) => {},
    mutateAsync: async (..._a: unknown[]) => ({} as DepositClaimResponse),
    reset: () => {},
    data: undefined as DepositClaimResponse | undefined,
    error: null,
    isLoading: false,
    isPending: false,
  };
}
