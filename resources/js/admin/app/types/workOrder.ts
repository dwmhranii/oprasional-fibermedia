export type WorkOrderType = 'psb' | 'complaint';

export type WorkOrderPriority = 'critical' | 'high' | 'medium' | 'low';

export type WorkOrderStatus = 
  | 'assigned' 
  | 'on_the_way' 
  | 'in_progress' 
  | 'phase_1_done' 
  | 'phase_1_submitted' 
  | 'phase_1_completed'
  | 'phase_2_done' 
  | 'phase_2_complete'
  | 'submitted'
  | 'approved'
  | 'resolved'
  | 'completed' 
  | 'closed'
  | 'returned' 
  | 'cancelled';

export interface WorkOrderCoordinates {
  lat: number;
  lng: number;
}

export interface WorkOrderItem {
  id: string; // e.g. "WO-CMP-12" | "WO-TSK-4"
  raw_id: number;
  type: WorkOrderType;
  type_label: string;
  ticket_number: string;
  title: string;
  category: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  area: string;
  coordinates?: WorkOrderCoordinates;
  priority: WorkOrderPriority;
  status: WorkOrderStatus | string;
  is_admin_finalized?: boolean;
  lifecycle_stage?: string;
  lifecycle_label?: string;
  review_tier?: string;
  is_rework?: boolean;
  is_flagged?: boolean;
  is_qa_waiting?: boolean;
  sla_pause_reason_type?: 'customer' | 'validation' | null;
  assigned_team?: string;
  review_status?: string;
  review_flags?: string[];
  qa_submitted_at?: string | null;
  qa_deadline_at?: string | null;
  qa_bypassed_timeout?: boolean;
  is_qa_expired?: boolean;
  is_two_phase: boolean;
  phase_1_done: boolean;
  phase_2_done: boolean;
  tab_category?: string;
  auto_reassign_due_at?: string | null;
  sla_due_at: string | null;
  is_sla_breached: boolean;
  is_paused?: boolean;
  sla_paused_at?: string | null;
  pause_reason?: string | null;
  created_at: string;
}

export type WorkOrderTab =
  | 'all'
  | 'unassigned'
  | 'waiting_acceptance'
  | 'in_progress'
  | 'pending_customer'
  | 'qa_review'
  | 'admin_approval'
  | 'needs_review'
  | 'completed'
  | 'cancelled';

export interface WorkOrderCounts {
  all: number;
  unassigned: number;
  waiting_acceptance: number;
  in_progress: number;
  pending_customer?: number;
  qa_review: number;
  admin_approval: number;
  needs_review?: number;
  completed: number;
  cancelled?: number;
  sla_breached?: number;
}

export interface FleetTeamMember {
  id: number;
  name: string;
  phone: string;
}

export interface FleetTeamCurrentWorkOrder {
  id: string;
  type: WorkOrderType;
  ticket_number: string;
  customer_name: string;
  status: string;
}

export interface FleetTeam {
  name: string;
  member_count: number;
  members: FleetTeamMember[];
  total_active_wos: number;
  psb_count: number;
  complaint_count: number;
  status: 'busy' | 'standby';
  current_work_order: FleetTeamCurrentWorkOrder | null;
}

export interface FleetMapWorkOrder {
  id: string;
  type: WorkOrderType;
  ticket_number: string;
  title: string;
  customer_name: string;
  coordinates: WorkOrderCoordinates;
  status: string;
  assigned_team: string;
}

export interface LiveFleetSummary {
  total_active_work_orders: number;
  active_psb_count: number;
  active_complaints_count: number;
  active_teams_count: number;
}

export interface LiveFleetMapData {
  summary: LiveFleetSummary;
  teams: FleetTeam[];
  work_orders: FleetMapWorkOrder[];
}

export interface WorkOrderFilters {
  type?: 'all' | 'psb' | 'complaint';
  status?: 'active' | 'completed' | 'all';
  tab?: WorkOrderTab | string;
  date?: string;
  team?: string;
  search?: string;
}
