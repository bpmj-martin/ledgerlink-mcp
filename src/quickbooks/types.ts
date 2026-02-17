// Shared types for QuickBooks entity summaries returned by our tools.
// These are simplified views — the full QB API objects are much larger.

export interface InvoiceSummary {
  id: string;
  docNumber: string;
  customerName: string;
  totalAmount: number;
  balance: number;
  dueDate: string;
  txnDate: string;
  emailStatus: string;
}

export interface CustomerSummary {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
  balance: number;
  active: boolean;
}

export interface BillSummary {
  id: string;
  vendorName: string;
  totalAmount: number;
  balance: number;
  dueDate: string;
  txnDate: string;
}

export interface PaymentSummary {
  id: string;
  customerName: string;
  totalAmount: number;
  txnDate: string;
  paymentMethod?: string;
}

export interface ExpenseSummary {
  id: string;
  paymentType: string;
  totalAmount: number;
  txnDate: string;
  accountName?: string;
  vendorName?: string;
  memo?: string;
}

export interface VendorSummary {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
  balance: number;
  active: boolean;
}

export interface AccountSummary {
  id: string;
  name: string;
  accountType: string;
  accountSubType?: string;
  currentBalance: number;
  active: boolean;
}

export interface ItemSummary {
  id: string;
  name: string;
  type: string;
  unitPrice?: number;
  description?: string;
  active: boolean;
}
