// Hand-written types matching supabase/migrations/20261206120001_slotbook_core.sql.
// Keep in step with the migration (or replace with `supabase gen types` output later).

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type BusinessRow = {
  id: string; owner_id: string; name: string; slug: string; time_zone: string; currency: string; created_at: string;
};
export type ServiceRow = {
  id: string; business_id: string; name: string; duration_min: number; price_cents: number; deposit_cents: number;
  active: boolean; created_at: string;
};
export type WeeklyHoursRow = { business_id: string; day: number; is_open: boolean; start_time: string; end_time: string };
export type DayOffRow = { business_id: string; day: string };
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "expired";
export type BookingRow = {
  id: string; business_id: string; service_id: string; customer_name: string; customer_email: string; customer_phone: string;
  starts_at: string; ends_at: string; status: BookingStatus; deposit_cents: number; stripe_session_id: string | null;
  expires_at: string | null; created_at: string;
};

export type Database = {
  public: {
    Tables: {
      businesses: Table<BusinessRow, never, Partial<Pick<BusinessRow, "name" | "slug" | "time_zone" | "currency">>>;
      services: Table<
        ServiceRow,
        Pick<ServiceRow, "business_id" | "name" | "duration_min" | "price_cents" | "deposit_cents"> & { active?: boolean },
        Partial<Pick<ServiceRow, "name" | "duration_min" | "price_cents" | "deposit_cents" | "active">>
      >;
      weekly_hours: Table<WeeklyHoursRow, never, Partial<Pick<WeeklyHoursRow, "is_open" | "start_time" | "end_time">>>;
      days_off: Table<DayOffRow, DayOffRow, never>;
      // Insert is only allowed for the service role (server); the browser may only update status.
      bookings: Table<
        BookingRow,
        Pick<BookingRow, "business_id" | "service_id" | "customer_name" | "customer_email" | "customer_phone" | "starts_at" | "ends_at" | "deposit_cents">
          & { status?: BookingStatus; expires_at?: string | null; stripe_session_id?: string | null },
        { status?: BookingStatus; stripe_session_id?: string | null }
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      get_busy_ranges: {
        Args: { p_slug: string; p_from: string; p_to: string };
        Returns: { starts_at: string; ends_at: string }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
