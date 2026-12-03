// Placeholder — real hook shipped with the Rental addon.
export type TripType = "hourly" | "day_wise" | "month_wise" | "one_way" | "round_way";
export type ApiTripType = "hourly" | "day_wise" | "distance_wise";
export type DriverType = "driver" | "self";
export type LocationField = "pickup" | "destination";

export interface LocationValue {
  lat?: number | string;
  lng?: number | string;
  location_name?: string;
}

export interface PickedAddress {
  id?: number | string;
  lat?: number | string;
  lng?: number | string;
  address?: string;
}

export interface StoredRentalSearch {
  pickup_location?: LocationValue;
  destination_location?: LocationValue;
  tripType?: ApiTripType | string;
  trip_direction?: "one_way" | "round_way" | null;
  duration?: number | string;
  duration_unit?: string;
  selectedDate?: unknown;
  return_date?: unknown;
  driver_type?: DriverType;
  [key: string]: unknown;
}

export interface RentalTripTypesConfig {
  driver_driven?: { status?: number | boolean; bookable?: boolean; types?: string[] };
  self_driven?: { status?: number | boolean; bookable?: boolean; types?: string[] };
}

export const useRentalSearchForm = (..._args: unknown[]) => ({
  driverType: "driver" as DriverType,
  tripType: "hourly" as TripType,
  duration: 1,
  selectedDate: undefined,
  returnDate: undefined,
  pickup: {} as LocationValue,
  destination: {} as LocationValue,
  pickupAddressId: null,
  destinationAddressId: null,
  addressDrawerOpen: false,
  setAddressDrawerOpen: (..._a: unknown[]) => {},
  dateModalOpen: false,
  setDateModalOpen: (..._a: unknown[]) => {},
  isDirectional: false,
  isRoundWay: false,
  availableTripTypes: [] as TripType[],
  enabledDriverTypes: [] as DriverType[],
  fieldErrors: {},
  handleTripTypeChange: (..._a: unknown[]) => {},
  handleDriverTypeChange: (..._a: unknown[]) => {},
  handleDurationChange: (..._a: unknown[]) => {},
  handleDatesConfirm: (..._a: unknown[]) => {},
  restoreTripFromStore: () => {},
  openAddressDrawer: (..._a: unknown[]) => {},
  handleAddressPicked: (..._a: unknown[]) => {},
  handleSwapLocations: () => {},
  commitSearch: (): false => false,
  durationUnit: "",
  dateLabel: "",
  dateText: "",
  isDestinationTarget: false,
  mapStartLocation: undefined,
});

export type RentalSearchForm = ReturnType<typeof useRentalSearchForm>;
