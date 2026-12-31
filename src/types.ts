export interface WeighingRow {
  id: string;
  cardNo: string;
  name: string;
  bagCount: string;
  grossWeight: string;
  bagWeight: string;
  rejectedWeight: string;
  waterWeight: string;
  otherWeight: string;
  manualNetOverride?: string;
}

export interface WeighingSheet {
  id: string;
  title: string;
  route: string;
  date: string; // YYYY-MM-DD
  collectorName: string;
  vehicleNo: string;
  notes: string;
  rows: WeighingRow[];
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  cardNo: string;
  name: string;
  route?: string;
  phone?: string;
}

export interface AppSettings {
  defaultTitle: string;
  defaultRoute: string;
  autoBagWeightEnabled: boolean;
  weightPerBagKg: number;
  printMinRows: number;
}

export interface SheetTotals {
  filledCount: number;
  bagCount: number;
  grossWeight: number;
  bagWeight: number;
  rejectedWeight: number;
  waterWeight: number;
  otherWeight: number;
  totalDeductions: number;
  netWeight: number;
  negativeRowCount: number;
}

export interface MonthlySupplierEntry {
  key: string;
  date: string; // YYYY-MM-DD
  sheetRoute: string;
  bagCount: number;
  grossWeight: number;
  bagWeight: number;
  rejectedWeight: number;
  waterWeight: number;
  otherWeight: number;
  totalDeductions: number;
  netWeight: number;
}

export interface MonthlySupplierReport {
  cardKey: string; // normalized lowercase key
  cardNo: string;
  name: string;
  entries: MonthlySupplierEntry[];
  daysCount: number;
  bagCount: number;
  grossWeight: number;
  bagWeight: number;
  rejectedWeight: number;
  waterWeight: number;
  otherWeight: number;
  totalDeductions: number;
  netWeight: number;
}

export interface TeaPacketEntry {
  id: string;
  date: string; // YYYY-MM-DD
  cardNo: string;
  name: string;
  packets: number;
  note?: string;
  createdAt: string;
}

export interface MonthlyTeaPacketSummary {
  cardKey: string;
  cardNo: string;
  name: string;
  totalPackets: number;
  daysCount: number;
  entries: TeaPacketEntry[];
}

export type ActiveTab = 'sheet' | 'tea' | 'lookup' | 'archive' | 'monthly' | 'suppliers';
export type SheetViewMode = 'table' | 'quick';
export type PrintMode =
  | 'daily'
  | 'monthly-single'
  | 'monthly-all'
  | 'monthly-summary'
  | 'tea-monthly'
  | 'tea-daily';
