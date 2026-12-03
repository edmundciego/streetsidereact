// Placeholder — real logic shipped with the Rental addon.
export type DetailsTripType =
  | "hourly"
  | "day_wise"
  | "month_wise"
  | "one_way"
  | "round_way";

export interface TripOption {
  value: DetailsTripType;
  unitPrice: number;
  originalUnitPrice: number | null;
}

export interface VehiclePricing {
  [key: string]: unknown;
}

export interface TripLimits {
  status?: number | boolean | null;
  min_duration?: number | null;
  max_duration?: number | null;
  min_distance?: number | null;
  max_distance?: number | null;
}

export interface RentalTripTypesConfig {
  driver_driven?: { status?: number; types?: string[]; bookable?: boolean } | null;
  self_driven?: { status?: number; types?: string[]; bookable?: boolean } | null;
}

export interface TripFare {
  total: number;
  original: number | null;
  stayCharge: number;
}

export interface SearchSelection {
  tripType: DetailsTripType;
  amount: number | null;
  driverType: "driver" | "self" | null;
  stayDays: number;
}

export const fromApiTripType = (..._args: unknown[]): DetailsTripType | null => null;
export const toNewApiTripType = (..._args: unknown[]): string => "";
export const isDistanceTrip = (..._args: unknown[]): boolean => false;
export const hasFlowPricing = (..._args: unknown[]): boolean => false;
export const bookableDriverTypes = (..._args: unknown[]): ("driver" | "self")[] => [];
export const buildTripOptions = (..._args: unknown[]): TripOption[] => [];
export const tripTypesByDriver = (..._args: unknown[]) => ({ driver: [], self: [] });
export const computeTripFare = (..._args: unknown[]): TripFare => ({
  total: 0,
  original: null,
  stayCharge: 0,
});
export const stayDaysBetween = (..._args: unknown[]): number => 0;
export const selectionFromSearch = (..._args: unknown[]): SearchSelection | null => null;
export const searchPatchFor = (..._args: unknown[]) => ({});
export const searchFromTrip = (..._args: unknown[]) => ({});
export const lengthInHours = (..._args: unknown[]): number => 0;
export const tripLimitError = (..._args: unknown[]) => null;
