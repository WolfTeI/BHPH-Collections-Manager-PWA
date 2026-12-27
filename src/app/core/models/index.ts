export type NoticeLevel = 'FirstNotice' | 'SecondNotice' | 'ThirdNotice' | 'PostThirdNotice' | 'FinalNotice' | 'UpToDate';
export type DealStatus = 'Active' | 'Delinquent' | 'InRepo' | 'Repossessed' | 'ChargedOff' | 'PaidOff' | 'Cancelled' | 'Bulk';
export type BankChannel = 'Zelle' | 'CashApp' | 'AtmDeposit' | 'CardPaymentech' | 'AchCollection' | 'WireTransfer' | 'Other';
export type ReconciliationStatus = 'AutoMatch' | 'ProbableMatch' | 'Unmatched' | 'Applied' | 'Ignored' | 'Reversed';
export type InstallmentType = 'DownPayment' | 'Pup' | 'Monthly';
export type ArrangementStatus = 'PendingContact' | 'AgreementReached' | 'PaymentPromise' | 'NoAnswer' | 'PartialPayment';
export type PaymentFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export interface Deal {
  deal_id: string;
  buyer_name: string;
  phone?: string;
  email?: string;
  vehicle_desc: string;
  stock_no?: string;
  vin?: string;
  deal_date: string;
  principal_balance: number;
  interest_balance: number;
  total_balance: number;
  contracted_payment: number;
  due_amount: number;
  next_due_date: string;
  days_past_due: number;
  remaining_payments: number;
  down_payment_balance: number;
  status: DealStatus;
  insurance_company?: string;
  insurance_policy_no?: string;
  insurance_due_date?: string;
  insurance_status?: 'Active' | 'DueSoon' | 'Expired' | 'Canceled';
  payment_frequency?: PaymentFrequency;
  whatsapp_group_url?: string;
}

export interface PaymentArrangement {
  id?: number;
  deal_id: string;
  status: ArrangementStatus;
  note: string;
  promise_date?: string;
  created_at: string;
}

export type ReputationTier = 'TierA' | 'TierB' | 'TierC';

export interface EnrichedDeal {
  deal_id: string;
  buyer_name: string;
  phone?: string;
  email?: string;
  vehicle_desc: string;
  stock_no?: string;
  vin?: string;
  deal_date: string;
  principal_balance: number;
  interest_balance: number;
  total_balance: number;
  contracted_payment: number;
  due_amount: number;
  next_due_date: string;
  days_past_due: number;
  remaining_payments: number;
  down_payment_balance: number;
  status: DealStatus;
  notice_level: NoticeLevel;
  is_due_soon: boolean;
  active_arrangement?: PaymentArrangement;
  client_display_name: string;
  reputation_tier: ReputationTier;
  reputation_score: number;
  grace_days: number;
  insurance_company?: string;
  insurance_policy_no?: string;
  insurance_due_date?: string;
  insurance_status?: 'Active' | 'DueSoon' | 'Expired' | 'Canceled';
  payment_frequency?: PaymentFrequency;
  whatsapp_group_url?: string;
}

export interface DashboardMetrics {
  total_accounts: number;
  count_first_notice: number;
  count_second_notice: number;
  count_third_notice: number;
  count_post_third_notice: number;
  count_final_notice: number;
  count_urgent_repo: number;
  total_past_due_amount: number;
  count_due_soon: number;
  // Métricas ejecutivas y de cartera
  total_portfolio_balance: number;
  total_principal_balance: number;
  total_interest_balance: number;
  total_contracted_monthly: number;
  collection_efficiency_rate: number;
  capital_at_risk: number;
  total_pup_balance: number;
  count_paid_off: number;
  count_repossessed: number;
  repo_rate: number;
  // Distribución por perfil de riesgo
  tier_a_count: number;
  tier_b_count: number;
  tier_c_count: number;
  // Antigüedad de mora (Aging)
  aging_current: number;
  aging_1_7: number;
  aging_8_15: number;
  aging_16_30: number;
  aging_31_plus: number;
}

export interface SuggestedSplitItem {
  deal_id: string;
  buyer_name: string;
  vehicle_desc: string;
  amount: number;
  note: string;
}

export interface SuggestedSplit {
  client_name: string;
  total_amount: number;
  items: SuggestedSplitItem[];
}

export interface BankTransaction {
  id?: number;
  posting_date: string;
  raw_description: string;
  amount: number;
  channel: BankChannel;
  extracted_payer_name?: string;
  reference_code?: string;
  matched_deal_id?: string;
  matched_buyer_name?: string;
  match_score: number;
  status: ReconciliationStatus;
  suggested_split?: SuggestedSplit;
  matched_notice_id?: number;
  notice_note?: string;
}

export interface PaymentNotice {
  id?: number;
  deal_id: string;
  amount: number;
  channel: string;
  payer_name?: string;
  reference_note?: string;
  notice_date: string;
  image_data?: string;
  status: 'InTransit' | 'Pending' | 'Matched' | 'Reconciled' | 'Dismissed';
  matched_bank_tx_id?: number;
  payment_id?: number;
  created_at?: string;
  buyer_name?: string;
  vehicle_desc?: string;
}

export interface PupInstallment {
  id?: number;
  deal_id: string;
  sequence_num: number;
  due_date: string;
  amount: number;
  tag_amount: number;
  description: string;
  installment_type: InstallmentType;
  is_paid: boolean;
  paid_date?: string;
}

export interface PupContract {
  deal_id: string;
  total_down_payment: number;
  initial_down_paid: number;
  frequency: string;
  monthly_payment_amount: number;
  first_monthly_date: string;
  installments: PupInstallment[];
}

export interface Payment {
  id?: number;
  deal_id: string;
  bank_transaction_id?: number;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference: string;
  payer_name: string;
  receipt_issued: boolean;
  created_at?: string;
}

export interface SplitPaymentItem {
  deal_id: string;
  amount: number;
  payer_name?: string;
  note?: string;
}

export interface OfficialReceipt {
  receipt_number: string;
  dealership_name: string;
  dealership_address: string;
  dealership_phone: string;
  receipt_date: string;
  deal_id: string;
  customer_name: string;
  vehicle_info: string;
  vin: string;
  amount_paid: number;
  payment_method: string;
  reference_code: string;
  remaining_balance: number;
  next_payment_due_date: string;
  next_payment_due_amount: number;
  status_message: string;
}

export interface PayerAlias {
  id?: number;
  deal_id: string;
  alias_name: string;
  notes?: string;
}

export interface MonthlyRevenueDto {
  month: string; // YYYY-MM
  total_collected: number;
  expected_amount: number;
  payments_count: number;
  zelle_amount: number;
  cash_amount: number;
  card_amount: number;
  other_amount: number;
}

export interface PaymentReportItemDto {
  payment_id: number;
  payment_date: string;
  deal_id: string;
  buyer_name: string;
  vehicle_desc: string;
  amount: number;
  payment_method: string;
  reference: string;
  payer_name: string;
}

export interface MonthlyFinancialReportDto {
  month: string;
  generated_at: string;
  dealership_name: string;
  dealership_address: string;
  dealership_phone: string;
  total_collected: number;
  payments_count: number;
  zelle_total: number;
  cash_total: number;
  card_total: number;
  other_total: number;
  payments: PaymentReportItemDto[];
}

export interface DiscrepancyPaymentProof {
  payment_id: number;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference: string;
}

export interface DealDiscrepancy {
  deal_id: string;
  buyer_name: string;
  current_due_amount: number;
  imported_due_amount: number;
  current_days_past_due: number;
  imported_days_past_due: number;
  current_next_due_date: string;
  imported_next_due_date: string;
  recent_payments?: DiscrepancyPaymentProof[];
  is_justified_by_local_payment?: boolean;
  possible_direct_dealer_payment?: boolean;
  audit_note?: string;
  payment_frequency?: string;
  contracted_payment?: number;
}

export interface MissingDealDiscrepancy {
  deal_id: string;
  buyer_name: string;
  vehicle_desc: string;
  total_balance: number;
  due_amount: number;
  days_past_due: number;
  current_status: string;
}

export interface ImportDealsResult {
  total_processed: number;
  new_inserted: number;
  existing_preserved: number;
  rematched_transactions: number;
  discrepancies: DealDiscrepancy[];
  missing_deals: MissingDealDiscrepancy[];
}

export interface InsuranceImportResult {
  total_rows: number;
  updated_deals: number;
  vins_updated: number;
  not_found_deals: string[];
}

export interface AuthStatusDto {
  is_enabled: boolean;
  username?: string | null;
}

export interface AuthResultDto {
  success: boolean;
  message: string;
  username?: string | null;
}

export * from './bulk.model';
export * from './notice-config.model';




