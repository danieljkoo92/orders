export type PageKey =
  | "dashboard"
  | "orders"
  | "kitchen"
  | "bar"
  | "manager"
  | "menu"
  | "areas"
  | "staff"
  | "reservations"
  | "billing"
  | "history"
  | "settings";

export type BusinessType =
  | "Restaurant"
  | "Cafe"
  | "Bar"
  | "Karaoke"
  | "Lounge"
  | "Private Rooms"
  | "Table Service"
  | "Counter Service"
  | "Custom";

export type OrderStatus =
  | "draft"
  | "sent"
  | "preparing"
  | "ready"
  | "served"
  | "paid"
  | "cancelled";

export type FulfillmentStation = "kitchen" | "bar" | "service";

export type TableStatus = "open" | "seated" | "ordering" | "served" | "needs-help" | "cleaning";

export type StaffRole = "Owner" | "Manager" | "Server" | "Bartender" | "Kitchen";

export type Modifier = {
  id: string;
  name: string;
  price: number;
};

export type ModifierGroup = {
  id: string;
  name: string;
  required?: boolean;
  multi?: boolean;
  options: Modifier[];
};

export type MenuCategory = {
  id: string;
  name: string;
  station: FulfillmentStation;
  color: string;
};

export type MenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  station: FulfillmentStation;
  favorite?: boolean;
  available?: boolean;
  modifierGroups?: ModifierGroup[];
};

export type Area = {
  id: string;
  name: string;
  type: "Dining" | "Bar" | "Patio" | "Rooms" | "Counter" | "Service" | "Lounge" | "Custom";
};

export type TableRoom = {
  id: string;
  areaId: string;
  name: string;
  seats: number;
  status: TableStatus;
};

export type OrderItem = {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  station: FulfillmentStation;
  modifiers: Modifier[];
  notes?: string;
  status: "queued" | "sent" | "preparing" | "ready" | "served" | "voided";
  voidReason?: string;
};

export type Payment = {
  id: string;
  method: "Card" | "Cash" | "Room Charge" | "Comp";
  amount: number;
  paidAt: string;
};

export type Order = {
  id: string;
  number: string;
  tableId: string;
  tableName: string;
  areaName: string;
  guestCount: number;
  serverId: string;
  serverName: string;
  status: OrderStatus;
  items: OrderItem[];
  discountPercent: number;
  tipPercent: number;
  serviceChargePercent: number;
  taxRate: number;
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
  notes?: string;
};

export type Staff = {
  id: string;
  name: string;
  role: StaffRole;
  pin: string;
  status: "Clocked in" | "Break" | "Off";
  station: FulfillmentStation | "floor";
};

export type Business = {
  id: string;
  name: string;
  brandTone: string;
};

export type Location = {
  id: string;
  businessId: string;
  name: string;
  address: string;
  timezone: string;
};

export type NavLabels = Record<PageKey, string>;

export type StoreConfig = {
  version: number;
  businessType: BusinessType;
  businessName: string;
  logoText: string;
  brandTone: string;
  primaryColor: string;
  accentColor: string;
  entitySingular: string;
  entityPlural: string;
  orderName: string;
  navigation: NavLabels;
  stationLabels: Record<FulfillmentStation, string>;
  tableStatusLabels: Record<TableStatus, string>;
  orderStatusLabels: Record<OrderStatus, string>;
  receiptHeader: string;
  receiptFooter: string;
  reservationsEnabled: boolean;
  packagesEnabled: boolean;
  toGoEnabled: boolean;
  tabOrdersEnabled: boolean;
  allowedOrderModes: string[];
  floorSections: string[];
  staffRoles: StaffRole[];
  permissions: Record<StaffRole, string[]>;
  specials: Array<{ id: string; name: string; price: number; description: string; active: boolean }>;
};

export type Reservation = {
  id: string;
  guestName: string;
  entityId: string;
  entityName: string;
  partySize: number;
  startsAt: string;
  status: "Booked" | "Seated" | "Cancelled";
  notes?: string;
};

export type Settings = {
  taxRate: number;
  serviceChargePercent: number;
  defaultTipPercent: number;
  managerPin: string;
  currency: "USD";
  darkMode: boolean;
  receiptFooter: string;
  autoSendBarItems: boolean;
};

export type VoiceParseResult = {
  tableName?: string;
  items: Array<{
    menuItemId?: string;
    name: string;
    quantity: number;
    notes?: string;
  }>;
  confidence: "placeholder" | "browser-speech" | "typed-demo";
  warnings: string[];
};
