export type ChartType = 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'table';
export type GroupBy = 'daily' | 'weekly' | 'monthly';
export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_14_days'
  | 'last_30_days'
  | 'month_to_date'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'year_to_date'
  | 'last_1_year'
  | 'custom';

export type DashboardVisibility = 'PRIVATE' | 'OUTLET_SHARED' | 'SPECIFIC_MEMBERS';

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface ChartSeries {
  name: string;
  metric_key: string;
  data: ChartDataPoint[];
  color: string;
}

export interface ReportMeta {
  report_type: string;
  total_rows: number;
  date_from: string;
  date_to: string;
  group_by: string;
  outlet_names: string[];
  summary: Record<string, number>;
}

export interface ReportExecutionPayload {
  meta: ReportMeta;
  rows: Record<string, any>[];
  chart_series: ChartSeries[];
}

export interface CustomReportCard {
  id: number;
  dashboard_id: number;
  client_id: number;
  created_by_user_id: number;
  title: string;
  report_type: string;
  domain?: string;
  chart_type: ChartType;
  group_by: GroupBy;
  date_preset: DatePreset;
  date_from?: string | null;
  date_to?: string | null;
  selected_metrics: string[];
  outlet_ids: number[];
  filters: Record<string, any>;
  display_order: number;
  card_width: number;
  created_at: string;
}

export interface CustomDashboard {
  id: number;
  client_id: number;
  created_by_user_id: number;
  outlet_id?: number | null;
  name: string;
  description?: string | null;
  icon: string;
  visibility: DashboardVisibility;
  shared_members: Array<{ user_id: number; role: 'VIEWER' | 'EDITOR'; email?: string; name?: string }>;
  is_default: boolean;
  display_order: number;
  card_count: number;
  cards: CustomReportCard[];
  created_at: string;
}

export interface MetricDefinition {
  key: string;
  label: string;
  category: 'REVENUE' | 'YIELD' | 'OPERATIONS' | 'PAYMENT' | 'GUEST' | 'CHANNELS' | 'HOUSEKEEPING';
  unit: '₹' | '%' | 'count' | 'nights' | 'mins';
  color: string;
}

export const AVAILABLE_METRICS: MetricDefinition[] = [
  // Revenue
  { key: 'room_revenue', label: 'Room Revenue', category: 'REVENUE', unit: '₹', color: '#7c3aed' },
  { key: 'total_revenue', label: 'Total Revenue', category: 'REVENUE', unit: '₹', color: '#2563eb' },
  { key: 'fb_revenue', label: 'F&B Revenue', category: 'REVENUE', unit: '₹', color: '#f59e0b' },
  { key: 'other_revenue', label: 'Other Revenue', category: 'REVENUE', unit: '₹', color: '#10b981' },
  { key: 'tax_collected', label: 'Tax Collected', category: 'REVENUE', unit: '₹', color: '#6b7280' },
  
  // Yield & Performance
  { key: 'occupancy_pct', label: 'Occupancy Rate', category: 'YIELD', unit: '%', color: '#06b6d4' },
  { key: 'adr', label: 'Average Daily Rate (ADR)', category: 'YIELD', unit: '₹', color: '#f97316' },
  { key: 'revpar', label: 'RevPAR', category: 'YIELD', unit: '₹', color: '#84cc16' },
  { key: 'avg_length_of_stay', label: 'Avg Length of Stay (ALOS)', category: 'YIELD', unit: 'nights', color: '#0284c7' },
  { key: 'room_nights_sold', label: 'Room Nights Sold', category: 'YIELD', unit: 'count', color: '#7c3aed' },
  
  // Payments
  { key: 'cash_collected', label: 'Cash Collected', category: 'PAYMENT', unit: '₹', color: '#14b8a6' },
  { key: 'upi_collected', label: 'UPI / Digital', category: 'PAYMENT', unit: '₹', color: '#8b5cf6' },
  { key: 'card_collected', label: 'Card Transactions', category: 'PAYMENT', unit: '₹', color: '#ec4899' },
  
  // Operations
  { key: 'arrivals_count', label: 'Arrivals Count', category: 'OPERATIONS', unit: 'count', color: '#3b82f6' },
  { key: 'departures_count', label: 'Departures Count', category: 'OPERATIONS', unit: 'count', color: '#ef4444' },
  { key: 'active_bookings', label: 'Active Bookings', category: 'OPERATIONS', unit: 'count', color: '#a855f7' },

  // Guest & Loyalty
  { key: 'new_guests_count', label: 'New Guests (Count)', category: 'GUEST', unit: 'count', color: '#22c55e' },
  { key: 'repeat_guests_count', label: 'Repeat Guests (Count)', category: 'GUEST', unit: 'count', color: '#6366f1' },
  { key: 'new_guests_pct', label: 'New Guests (%)', category: 'GUEST', unit: '%', color: '#10b981' },
  { key: 'repeat_guests_pct', label: 'Repeat Guests (%)', category: 'GUEST', unit: '%', color: '#8b5cf6' },
  { key: 'new_guest_revenue', label: 'New Guest Revenue', category: 'GUEST', unit: '₹', color: '#059669' },
  { key: 'repeat_guest_revenue', label: 'Repeat Guest Revenue', category: 'GUEST', unit: '₹', color: '#4f46e5' },
  { key: 'vip_guests_count', label: 'VIP Guests', category: 'GUEST', unit: 'count', color: '#eab308' },
  { key: 'corporate_bookings_count', label: 'Corporate / GST Guests', category: 'GUEST', unit: 'count', color: '#0ea5e9' },
  { key: 'total_guests_in_house', label: 'Total Guests / Pax', category: 'GUEST', unit: 'count', color: '#06b6d4' },

  // Booking Channels & Cancellations
  { key: 'walkin_bookings', label: 'Walk-In Bookings', category: 'CHANNELS', unit: 'count', color: '#f97316' },
  { key: 'direct_bookings', label: 'Direct Bookings', category: 'CHANNELS', unit: 'count', color: '#2563eb' },
  { key: 'whatsapp_bookings', label: 'WhatsApp Bookings', category: 'CHANNELS', unit: 'count', color: '#16a34a' },
  { key: 'website_bookings', label: 'Website Bookings', category: 'CHANNELS', unit: 'count', color: '#9333ea' },
  { key: 'cancellations_count', label: 'Cancellations', category: 'CHANNELS', unit: 'count', color: '#e11d48' },
  { key: 'no_shows_count', label: 'No-Shows', category: 'CHANNELS', unit: 'count', color: '#dc2626' },
  { key: 'cancellation_rate_pct', label: 'Cancellation & No-Show Rate', category: 'CHANNELS', unit: '%', color: '#f43f5e' },

  // Housekeeping & Maintenance
  { key: 'housekeeping_completed_count', label: 'Rooms Cleaned', category: 'HOUSEKEEPING', unit: 'count', color: '#14b8a6' },
  { key: 'avg_cleaning_time_mins', label: 'Avg Turnaround Time', category: 'HOUSEKEEPING', unit: 'mins', color: '#f59e0b' },
  { key: 'ooo_room_nights', label: 'OOO Room Nights', category: 'HOUSEKEEPING', unit: 'count', color: '#991b1b' },
  { key: 'maintenance_tickets_opened', label: 'Maintenance Tickets Opened', category: 'HOUSEKEEPING', unit: 'count', color: '#ea580c' },
  { key: 'maintenance_tickets_resolved', label: 'Maintenance Tickets Resolved', category: 'HOUSEKEEPING', unit: 'count', color: '#15803d' },
];

export const REPORT_TYPE_TEMPLATES = [
  {
    code: 'ROOM_REVENUE',
    name: 'Room Revenue Analysis',
    description: 'Lodging room charges and net room yield over time',
    defaultMetrics: ['room_revenue'],
    defaultChart: 'bar' as ChartType,
  },
  {
    code: 'DAILY_REVENUE',
    name: 'Total Revenue & F&B Mix',
    description: 'Aggregated revenue comparison across Room, F&B, and other folios',
    defaultMetrics: ['room_revenue', 'fb_revenue', 'total_revenue'],
    defaultChart: 'bar' as ChartType,
  },
  {
    code: 'OCCUPANCY',
    name: 'Occupancy Rate & Pace',
    description: 'Occupancy percentage curve and available room utilization',
    defaultMetrics: ['occupancy_pct'],
    defaultChart: 'line' as ChartType,
  },
  {
    code: 'ADR_REVPAR',
    name: 'ADR & RevPAR Yield Curve',
    description: 'Average Daily Rate compared against Revenue Per Available Room',
    defaultMetrics: ['adr', 'revpar'],
    defaultChart: 'line' as ChartType,
  },
  {
    code: 'PAYMENT_METHODS',
    name: 'Payment Methods Distribution',
    description: 'Cash vs UPI vs Card front desk settlement split',
    defaultMetrics: ['cash_collected', 'upi_collected', 'card_collected'],
    defaultChart: 'donut' as ChartType,
  },
  {
    code: 'ARRIVALS_DEPARTURES',
    name: 'Arrivals & Departures Movement',
    description: 'Daily guest inflow and checkout pacing volume',
    defaultMetrics: ['arrivals_count', 'departures_count'],
    defaultChart: 'bar' as ChartType,
  },
];
