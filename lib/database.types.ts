/**
 * Hand-maintained database types for ScrapSetu (mirrors supabase/migrations).
 * Regenerate with `pnpm dlx supabase gen types typescript` once a live
 * project is linked; keep the shape identical.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** Insert type helper: columns in K have DB defaults and may be omitted. */
type WithDefaults<Row, K extends keyof Row> = Omit<Row, K> &
  Partial<Pick<Row, K>>;

export type BusinessType =
  | "aggregator"
  | "dismantler"
  | "mill"
  | "foundry"
  | "recycler"
  | "trader"
  | "foreign_exporter";

export type KycStatus = "pending_review" | "verified" | "rejected";

export type ListingStatus =
  | "draft"
  | "active"
  | "in_deal"
  | "sold"
  | "expired"
  | "removed";

export type RfqStatus =
  | "active"
  | "matched"
  | "fulfilled"
  | "expired"
  | "cancelled";

export type RfqFrequency = "one_time" | "weekly" | "monthly";

export type QuoteStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "countered"
  | "expired"
  | "withdrawn";

export type DealState =
  | "created"
  | "advance_pending"
  | "advance_paid"
  | "pickup_scheduled"
  | "in_transit"
  | "delivered"
  | "weighed"
  | "qc_pending"
  | "qc_passed"
  | "disputed"
  | "renegotiated"
  | "admin_resolved"
  | "settlement_pending"
  | "settled"
  | "closed"
  | "cancelled"
  | "cancelled_refund";

export type ActorRole = "buyer" | "seller" | "admin" | "system";

export type MaterialUnit = "MT" | "KG";

export type LoadingResponsibility = "seller" | "buyer" | "negotiable";

export type Incoterm = "FOB" | "CIF" | "CFR";

export type DealDocumentKind =
  | "weighbridge_slip"
  | "qc_photo"
  | "invoice"
  | "eway_bill"
  | "lc_copy"
  | "other";

export type BusinessDocumentKind =
  | "gst_certificate"
  | "premises_photo"
  | "cancelled_cheque";

export type PaymentDirection = "buyer_in" | "seller_out" | "refund";

export type DisputeStatus = "open" | "resolved";

export type DisputeResolution = "release_full" | "release_partial" | "refund";

export type NotificationChannel = "in_app" | "console" | "whatsapp" | "sms";

export type NotificationStatus = "pending" | "sent" | "read";

export type PricePointSource = "admin" | "deal";

export interface BusinessRoles {
  buyer: boolean;
  seller: boolean;
  [key: string]: Json | undefined;
}

export interface PaymentTerms {
  /** Advance percentage: 100 | 50 | 30 | 0 (0 = against delivery). */
  advance_pct: number;
  note?: string;
  [key: string]: Json | undefined;
}

export interface DealAmounts {
  gross: number;
  advance_due: number;
  advance_received: number;
  balance_due: number;
  commission: number;
  net_to_seller: number;
  /** Set when weighed/renegotiated amounts differ from agreed. */
  revised_gross?: number;
  [key: string]: Json | undefined;
}

type BusinessRow = {
  id: string;
  owner_user_id: string;
  legal_name: string;
  trade_name: string | null;
  type: BusinessType;
  gstin: string | null;
  kyc_status: KycStatus;
  kyc_rejection_reason: string | null;
  is_international: boolean;
  country: string;
  address: string | null;
  city: string;
  state: string;
  pin: string | null;
  roles: BusinessRoles;
  registration_number: string | null;
  export_license: string | null;
  iec_counterpart: string | null;
  rating_avg: number | null;
  rating_count: number;
  created_at: string;
}

type BusinessDocumentRow = {
  id: string;
  business_id: string;
  kind: BusinessDocumentKind;
  storage_path: string;
  uploaded_at: string;
}

type MaterialCategoryRow = {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

type MaterialGradeRow = {
  id: string;
  category_id: string;
  subcategory: string | null;
  slug: string;
  name: string;
  isri_code: string | null;
  unit: MaterialUnit;
  description: string | null;
  hsn_code: string | null;
  image_path: string | null;
  sort_order: number;
}

type ListingRow = {
  id: string;
  business_id: string;
  grade_id: string;
  quantity: number;
  unit: MaterialUnit;
  price_expectation: number | null;
  is_negotiable: boolean;
  city: string;
  state: string;
  address: string | null;
  photos: string[];
  available_from: string | null;
  available_until: string | null;
  loading_responsibility: LoadingResponsibility;
  payment_terms_pref: PaymentTerms;
  description: string | null;
  is_import: boolean;
  origin_country: string | null;
  incoterm: Incoterm | null;
  status: ListingStatus;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

type RfqRow = {
  id: string;
  business_id: string;
  grade_id: string;
  quantity: number;
  unit: MaterialUnit;
  target_price: number | null;
  delivery_city: string;
  delivery_state: string;
  needed_by: string | null;
  frequency: RfqFrequency;
  quality_notes: string | null;
  payment_terms: PaymentTerms;
  status: RfqStatus;
  expires_at: string;
  created_at: string;
}

type QuoteRow = {
  id: string;
  listing_id: string | null;
  rfq_id: string | null;
  deal_id: string | null;
  from_business: string;
  to_business: string;
  price_per_unit: number;
  quantity: number;
  unit: MaterialUnit;
  payment_terms: PaymentTerms;
  delivery_terms: string | null;
  loading_terms: string | null;
  valid_until: string;
  status: QuoteStatus;
  parent_quote_id: string | null;
  created_at: string;
}

type DealRow = {
  id: string;
  quote_id: string;
  listing_id: string | null;
  rfq_id: string | null;
  buyer_business_id: string;
  seller_business_id: string;
  grade_id: string;
  agreed_qty: number;
  unit: MaterialUnit;
  agreed_price: number;
  actual_weight: number | null;
  state: DealState;
  virtual_account_ref: string | null;
  commission_rate: number;
  amounts: DealAmounts;
  payment_terms: PaymentTerms;
  created_at: string;
  updated_at: string;
}

type DealEventRow = {
  id: string;
  deal_id: string;
  from_state: DealState | null;
  to_state: DealState;
  actor_id: string | null;
  actor_role: ActorRole;
  note: string | null;
  metadata: Json;
  created_at: string;
}

type DealMessageRow = {
  id: string;
  deal_id: string;
  sender_business_id: string;
  sender_user_id: string;
  body: string;
  attachments: Json;
  created_at: string;
}

type DealDocumentRow = {
  id: string;
  deal_id: string;
  kind: DealDocumentKind;
  storage_path: string;
  uploaded_by: string;
  created_at: string;
}

type PaymentRow = {
  id: string;
  deal_id: string;
  direction: PaymentDirection;
  amount: number;
  method: string | null;
  reference: string | null;
  recorded_by: string;
  recorded_at: string;
}

type DisputeRow = {
  id: string;
  deal_id: string;
  raised_by: string;
  reason: string;
  evidence: Json;
  status: DisputeStatus;
  resolution: DisputeResolution | null;
  resolution_note: string | null;
  revised_amount: number | null;
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

type RatingRow = {
  id: string;
  deal_id: string;
  from_business: string;
  to_business: string;
  stars: number;
  comment: string | null;
  created_at: string;
}

type NotificationRow = {
  id: string;
  user_id: string;
  channel: NotificationChannel;
  template_key: string;
  payload: Json;
  status: NotificationStatus;
  created_at: string;
}

type PricePointRow = {
  id: string;
  grade_id: string;
  city: string;
  price_min: number;
  price_max: number;
  unit: MaterialUnit;
  source: PricePointSource;
  recorded_on: string;
  created_at: string;
}

interface Rel {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
}

type Table<Row, DefaultCols extends keyof Row, Rels extends Rel[] = []> = {
  Row: Row;
  Insert: WithDefaults<Row, DefaultCols>;
  Update: Partial<Row>;
  Relationships: Rels;
};

/** FK metadata so PostgREST embedded selects resolve in types. */
type FkTo<Col extends string, Ref extends string> = {
  foreignKeyName: `${string}_${Col}_fkey`;
  columns: [Col];
  isOneToOne: false;
  referencedRelation: Ref;
  referencedColumns: ["id"];
};

export type Database = {
  public: {
    Tables: {
      businesses: Table<
        BusinessRow,
        | "id"
        | "trade_name"
        | "gstin"
        | "kyc_status"
        | "kyc_rejection_reason"
        | "is_international"
        | "country"
        | "address"
        | "pin"
        | "roles"
        | "registration_number"
        | "export_license"
        | "iec_counterpart"
        | "rating_avg"
        | "rating_count"
        | "created_at"
      >;
      business_documents: Table<
        BusinessDocumentRow,
        "id" | "uploaded_at",
        [FkTo<"business_id", "businesses">]
      >;
      material_categories: Table<MaterialCategoryRow, "id" | "sort_order">;
      material_grades: Table<
        MaterialGradeRow,
        | "id"
        | "subcategory"
        | "isri_code"
        | "unit"
        | "description"
        | "hsn_code"
        | "image_path"
        | "sort_order",
        [FkTo<"category_id", "material_categories">]
      >;
      listings: Table<
        ListingRow,
        | "id"
        | "unit"
        | "price_expectation"
        | "is_negotiable"
        | "address"
        | "photos"
        | "available_from"
        | "available_until"
        | "loading_responsibility"
        | "payment_terms_pref"
        | "description"
        | "is_import"
        | "origin_country"
        | "incoterm"
        | "status"
        | "expires_at"
        | "created_at"
        | "updated_at",
        [
          FkTo<"business_id", "businesses">,
          FkTo<"grade_id", "material_grades">,
        ]
      >;
      rfqs: Table<
        RfqRow,
        | "id"
        | "unit"
        | "target_price"
        | "needed_by"
        | "frequency"
        | "quality_notes"
        | "payment_terms"
        | "status"
        | "expires_at"
        | "created_at",
        [
          FkTo<"business_id", "businesses">,
          FkTo<"grade_id", "material_grades">,
        ]
      >;
      quotes: Table<
        QuoteRow,
        | "id"
        | "listing_id"
        | "rfq_id"
        | "deal_id"
        | "unit"
        | "delivery_terms"
        | "loading_terms"
        | "valid_until"
        | "status"
        | "parent_quote_id"
        | "created_at",
        [
          FkTo<"listing_id", "listings">,
          FkTo<"rfq_id", "rfqs">,
          FkTo<"deal_id", "deals">,
          FkTo<"from_business", "businesses">,
          FkTo<"to_business", "businesses">,
          FkTo<"parent_quote_id", "quotes">,
        ]
      >;
      deals: Table<
        DealRow,
        | "id"
        | "listing_id"
        | "rfq_id"
        | "unit"
        | "actual_weight"
        | "state"
        | "virtual_account_ref"
        | "commission_rate"
        | "payment_terms"
        | "created_at"
        | "updated_at",
        [
          FkTo<"quote_id", "quotes">,
          FkTo<"listing_id", "listings">,
          FkTo<"rfq_id", "rfqs">,
          FkTo<"buyer_business_id", "businesses">,
          FkTo<"seller_business_id", "businesses">,
          FkTo<"grade_id", "material_grades">,
        ]
      >;
      deal_events: Table<
        DealEventRow,
        "id" | "from_state" | "actor_id" | "note" | "metadata" | "created_at",
        [FkTo<"deal_id", "deals">]
      >;
      deal_messages: Table<
        DealMessageRow,
        "id" | "attachments" | "created_at",
        [FkTo<"deal_id", "deals">, FkTo<"sender_business_id", "businesses">]
      >;
      deal_documents: Table<
        DealDocumentRow,
        "id" | "created_at",
        [FkTo<"deal_id", "deals">]
      >;
      payments: Table<
        PaymentRow,
        "id" | "method" | "reference" | "recorded_at",
        [FkTo<"deal_id", "deals">]
      >;
      disputes: Table<
        DisputeRow,
        | "id"
        | "evidence"
        | "status"
        | "resolution"
        | "resolution_note"
        | "revised_amount"
        | "resolved_by"
        | "created_at"
        | "resolved_at",
        [FkTo<"deal_id", "deals">, FkTo<"raised_by", "businesses">]
      >;
      ratings: Table<
        RatingRow,
        "id" | "comment" | "created_at",
        [
          FkTo<"deal_id", "deals">,
          FkTo<"from_business", "businesses">,
          FkTo<"to_business", "businesses">,
        ]
      >;
      notifications: Table<
        NotificationRow,
        "id" | "channel" | "status" | "created_at"
      >;
      price_points: Table<
        PricePointRow,
        "id" | "unit" | "source" | "recorded_on" | "created_at",
        [FkTo<"grade_id", "material_grades">]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      business_type: BusinessType;
      kyc_status: KycStatus;
      listing_status: ListingStatus;
      rfq_status: RfqStatus;
      rfq_frequency: RfqFrequency;
      quote_status: QuoteStatus;
      deal_state: DealState;
      actor_role: ActorRole;
      material_unit: MaterialUnit;
      loading_responsibility: LoadingResponsibility;
      incoterm: Incoterm;
      deal_document_kind: DealDocumentKind;
      business_document_kind: BusinessDocumentKind;
      payment_direction: PaymentDirection;
      dispute_status: DisputeStatus;
      dispute_resolution: DisputeResolution;
      notification_channel: NotificationChannel;
      notification_status: NotificationStatus;
      price_point_source: PricePointSource;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
