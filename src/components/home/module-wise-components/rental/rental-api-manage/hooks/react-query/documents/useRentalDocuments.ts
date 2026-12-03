// Placeholder — real hook shipped with the Rental addon.
export type RentalDocumentType = "driving_license" | "national_id" | "passport";

export interface RentalDocumentFile {
  name: string;
  type: "image" | "pdf" | string;
  url: string;
}

export interface RentalDocument {
  id: number;
  type: RentalDocumentType;
  label?: string;
  number: string;
  expiry_date: string;
  expired: boolean;
  images: RentalDocumentFile[];
  status: "pending" | "approved" | "expired" | string;
  approved_at: string | null;
  updated_at: string;
}

export interface RentalDocumentsResponse {
  documents: RentalDocument[];
  requirements: {
    driving_license: number;
    identity: { status: number; types: RentalDocumentType[] };
  };
  missing: Array<"driving_license" | "identity">;
  ready: boolean;
}

export interface SaveRentalDocumentInput {
  type: RentalDocumentType;
  number: string;
  expiry_date: string;
  images: File[];
  keep_images: string[];
}

export const RENTAL_DOCUMENTS_QUERY_KEY = "rental-documents";

export const useGetRentalDocuments = (_enabled: boolean) => ({
  data: undefined as RentalDocumentsResponse | undefined,
  error: null,
  isLoading: false,
  isFetching: false,
  isFetched: false,
  isError: false,
  isSuccess: false,
  refetch: async (..._a: unknown[]) => ({}),
});

export const useSaveRentalDocument = () => ({
  mutate: (..._a: unknown[]) => {},
  mutateAsync: async (..._a: unknown[]) => ({} as RentalDocumentsResponse),
  reset: () => {},
  data: undefined as RentalDocumentsResponse | undefined,
  error: null,
  isLoading: false,
  isPending: false,
});
