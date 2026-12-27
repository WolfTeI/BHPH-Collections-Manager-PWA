export interface BulkPackage {
  id: number;
  name: string;
  agency_name: string;
  status: 'Active' | 'Closed';
  notes?: string | null;
  created_at: string;
}

export interface BulkDealAssignment {
  id: number;
  package_id: number;
  deal_id: string;
  buyer_name: string;
  vehicle_desc: string;
  original_debt: number;
  agreed_amount: number;
  agreed_percentage: number;
  status: 'Active' | 'Reverted' | 'Settled';
  assigned_at: string;
  reverted_at?: string | null;
  refund_amount?: number | null;
  notes?: string | null;
}

export interface BulkPackageSummary {
  id: number;
  name: string;
  agency_name: string;
  status: 'Active' | 'Closed';
  notes?: string | null;
  created_at: string;
  total_deals: number;
  active_deals: number;
  reverted_deals: number;
  total_debt: number;
  total_agreed_amount: number;
  total_refunded_amount: number;
  deals: BulkDealAssignment[];
}

export interface CreateBulkPackagePayload {
  name: string;
  agency_name: string;
  notes?: string | null;
}

export interface AssignDealToBulkPayload {
  package_id: number;
  deal_id: string;
  agreed_amount: number;
  agreed_percentage: number;
  notes?: string | null;
}

export interface RevertBulkDealResult {
  assignment_id: number;
  deal_id: string;
  buyer_name: string;
  refund_amount: number;
  reverted_at: string;
  message: string;
}
