import type {
  Area,
  Business,
  Location,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  Settings,
  Staff,
  StoreConfig,
  TableRoom,
} from "@/types/order-flow";

const now = new Date();

function minutesAgo(minutes: number) {
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

export const business: Business = {
  id: "business-1",
  name: "Order Flow",
  brandTone: "Fast, calm, premium service operations",
};

export const location: Location = {
  id: "location-1",
  businessId: business.id,
  name: "Downtown Service Floor",
  address: "125 Market Lane, New York, NY",
  timezone: "America/New_York",
};


export const defaultStoreConfig: StoreConfig = {
  version: 1,
  businessType: "Restaurant",
  businessName: "Order Flow",
  logoText: "OF",
  brandTone: "Fast, calm, service operations",
  primaryColor: "#f97316",
  accentColor: "#0f766e",
  entitySingular: "Table",
  entityPlural: "Tables",
  orderName: "Order",
  navigation: {
    dashboard: "Home",
    orders: "Order",
    kitchen: "Kitchen",
    bar: "Bar",
    manager: "Manager",
    menu: "Menu",
    areas: "Tables",
    staff: "Staff",
    reservations: "Reservations",
    billing: "Billing",
    history: "History",
    settings: "Owner Settings",
  },
  stationLabels: { kitchen: "Kitchen", bar: "Bar", service: "Service" },
  tableStatusLabels: {
    open: "Open",
    seated: "Seated",
    ordering: "Ordering",
    served: "Served",
    "needs-help": "Needs help",
    cleaning: "Cleaning",
  },
  orderStatusLabels: {
    draft: "Draft",
    sent: "Sent",
    preparing: "Preparing",
    ready: "Ready",
    served: "Served",
    paid: "Paid",
    cancelled: "Cancelled",
  },
  receiptHeader: "Order Flow",
  receiptFooter: "Thank you for visiting.",
  reservationsEnabled: true,
  packagesEnabled: true,
  toGoEnabled: true,
  tabOrdersEnabled: true,
  allowedOrderModes: ["Tables", "To-Go"],
  floorSections: ["Dining Room", "Bar", "Patio", "Counter"],
  staffRoles: ["Owner", "Manager", "Server", "Bartender", "Kitchen"],
  permissions: {
    Owner: ["all"],
    Manager: ["orders", "menu", "billing", "staff"],
    Server: ["orders", "billing"],
    Bartender: ["orders", "bar"],
    Kitchen: ["kitchen"],
  },
  specials: [
    { id: "special-happy-hour", name: "Happy Hour", price: 8, description: "Owner-editable special", active: true },
  ],
};

export const areas: Area[] = [
  { id: "area-main", name: "Dining Room", type: "Dining" },
  { id: "area-bar", name: "Bar Rail", type: "Bar" },
  { id: "area-patio", name: "Patio", type: "Patio" },
  { id: "area-rooms", name: "Private Rooms", type: "Rooms" },
  { id: "area-counter", name: "Counter", type: "Counter" },
];

export const tables: TableRoom[] = [
  { id: "t-1", areaId: "area-main", name: "Table 1", seats: 2, status: "seated" },
  { id: "t-2", areaId: "area-main", name: "Table 2", seats: 4, status: "ordering" },
  { id: "t-3", areaId: "area-main", name: "Table 3", seats: 6, status: "open" },
  { id: "t-4", areaId: "area-main", name: "Table 4", seats: 4, status: "served" },
  { id: "bar-1", areaId: "area-bar", name: "Bar 1", seats: 1, status: "ordering" },
  { id: "bar-2", areaId: "area-bar", name: "Bar 2", seats: 1, status: "open" },
  { id: "patio-7", areaId: "area-patio", name: "Patio 7", seats: 4, status: "needs-help" },
  { id: "room-5", areaId: "area-rooms", name: "Room 5", seats: 8, status: "ordering" },
  { id: "room-8", areaId: "area-rooms", name: "Room 8", seats: 10, status: "seated" },
  { id: "truck-1", areaId: "area-counter", name: "Window", seats: 0, status: "open" },
];

export const categories: MenuCategory[] = [
  { id: "cat-drinks", name: "Drinks", station: "bar", color: "teal" },
  { id: "cat-cocktails", name: "Cocktails", station: "bar", color: "cyan" },
  { id: "cat-small", name: "Small Plates", station: "kitchen", color: "amber" },
  { id: "cat-mains", name: "Mains", station: "kitchen", color: "green" },
  { id: "cat-dessert", name: "Dessert", station: "kitchen", color: "rose" },
  { id: "cat-service", name: "Service", station: "service", color: "slate" },
];

export const spicyGroup = {
  id: "mod-spice",
  name: "Heat",
  options: [
    { id: "mild", name: "Mild", price: 0 },
    { id: "hot", name: "Hot", price: 0 },
    { id: "extra-hot", name: "Extra hot", price: 0.75 },
  ],
};

export const drinkGroup = {
  id: "mod-drink",
  name: "Drink style",
  options: [
    { id: "light-ice", name: "Light ice", price: 0 },
    { id: "no-ice", name: "No ice", price: 0 },
    { id: "double", name: "Double", price: 5 },
  ],
};

export const sideGroup = {
  id: "mod-side",
  name: "Add-ons",
  multi: true,
  options: [
    { id: "egg", name: "Fried egg", price: 2 },
    { id: "avocado", name: "Avocado", price: 3 },
    { id: "extra-sauce", name: "Extra sauce", price: 1 },
  ],
};

export const menuItems: MenuItem[] = [
  {
    id: "item-lychee-soju",
    categoryId: "cat-drinks",
    name: "Lychee Soju",
    description: "Chilled bottle with lychee garnish.",
    price: 14,
    station: "bar",
    favorite: true,
    available: true,
    modifierGroups: [drinkGroup],
  },
  {
    id: "item-coke",
    categoryId: "cat-drinks",
    name: "Coke",
    description: "Bottle or fountain pour.",
    price: 4,
    station: "bar",
    favorite: true,
    available: true,
    modifierGroups: [drinkGroup],
  },
  {
    id: "item-espresso-martini",
    categoryId: "cat-cocktails",
    name: "Espresso Martini",
    description: "Vodka, coffee liqueur, cold brew.",
    price: 17,
    station: "bar",
    favorite: true,
    available: true,
    modifierGroups: [drinkGroup],
  },
  {
    id: "item-paloma",
    categoryId: "cat-cocktails",
    name: "Grapefruit Paloma",
    description: "Tequila, grapefruit, lime, mineral salt.",
    price: 16,
    station: "bar",
    favorite: false,
    available: true,
    modifierGroups: [drinkGroup],
  },
  {
    id: "item-fries",
    categoryId: "cat-small",
    name: "Fries",
    description: "Crisp potatoes, aioli.",
    price: 9,
    station: "kitchen",
    favorite: true,
    available: true,
    modifierGroups: [sideGroup],
  },
  {
    id: "item-wings",
    categoryId: "cat-small",
    name: "Korean Wings",
    description: "Double-fried wings, gochujang glaze.",
    price: 15,
    station: "kitchen",
    favorite: true,
    available: true,
    modifierGroups: [spicyGroup, sideGroup],
  },
  {
    id: "item-tacos",
    categoryId: "cat-small",
    name: "Short Rib Tacos",
    description: "Three tacos, pickled onion, cilantro.",
    price: 16,
    station: "kitchen",
    available: true,
    modifierGroups: [spicyGroup],
  },
  {
    id: "item-salmon",
    categoryId: "cat-mains",
    name: "Miso Salmon",
    description: "Miso glaze, rice, cucumber salad.",
    price: 27,
    station: "kitchen",
    favorite: true,
    available: true,
    modifierGroups: [sideGroup],
  },
  {
    id: "item-noodles",
    categoryId: "cat-mains",
    name: "Garlic Noodles",
    description: "Fresh noodles, herbs, parmesan.",
    price: 18,
    station: "kitchen",
    available: true,
    modifierGroups: [spicyGroup, sideGroup],
  },
  {
    id: "item-cheesecake",
    categoryId: "cat-dessert",
    name: "Yuzu Cheesecake",
    description: "Citrus curd, sesame crumble.",
    price: 11,
    station: "kitchen",
    available: true,
  },
  {
    id: "item-room-hour",
    categoryId: "cat-service",
    name: "Room Hour",
    description: "Karaoke room hourly service.",
    price: 45,
    station: "service",
    favorite: true,
    available: true,
  },
  {
    id: "item-corkage",
    categoryId: "cat-service",
    name: "Corkage",
    description: "Bottle service fee.",
    price: 20,
    station: "service",
    available: true,
  },
];

export const staff: Staff[] = [
  { id: "staff-1", name: "Mina Park", role: "Manager", pin: "2468", status: "Clocked in", station: "floor" },
  { id: "staff-2", name: "Alex Rivera", role: "Server", pin: "1357", status: "Clocked in", station: "floor" },
  { id: "staff-3", name: "Sam Lee", role: "Bartender", pin: "2244", status: "Clocked in", station: "bar" },
  { id: "staff-4", name: "Jordan Kim", role: "Kitchen", pin: "3355", status: "Clocked in", station: "kitchen" },
  { id: "staff-5", name: "Priya Shah", role: "Server", pin: "4411", status: "Break", station: "floor" },
];

function orderItem(
  id: string,
  menuItemId: string,
  quantity: number,
  status: OrderItem["status"],
  notes?: string,
): OrderItem {
  const item = menuItems.find((menuItem) => menuItem.id === menuItemId);
  if (!item) {
    throw new Error(`Missing menu item ${menuItemId}`);
  }

  return {
    id,
    menuItemId,
    name: item.name,
    price: item.price,
    quantity,
    station: item.station,
    modifiers: [],
    notes,
    status,
  };
}

export const orders: Order[] = [
  {
    id: "order-101",
    number: "101",
    tableId: "room-5",
    tableName: "Room 5",
    areaName: "Karaoke Rooms",
    guestCount: 6,
    serverId: "staff-2",
    serverName: "Alex Rivera",
    status: "preparing",
    items: [
      orderItem("oi-101-a", "item-lychee-soju", 2, "sent"),
      orderItem("oi-101-b", "item-fries", 1, "preparing", "No salt"),
      orderItem("oi-101-c", "item-coke", 1, "sent"),
    ],
    discountPercent: 0,
    tipPercent: 18,
    serviceChargePercent: 3,
    taxRate: 8.875,
    payments: [],
    createdAt: minutesAgo(18),
    updatedAt: minutesAgo(4),
    notes: "Birthday group, bring extra napkins.",
  },
  {
    id: "order-102",
    number: "102",
    tableId: "bar-1",
    tableName: "Bar 1",
    areaName: "Bar Rail",
    guestCount: 1,
    serverId: "staff-3",
    serverName: "Sam Lee",
    status: "ready",
    items: [
      orderItem("oi-102-a", "item-espresso-martini", 1, "ready"),
      orderItem("oi-102-b", "item-wings", 1, "ready", "Hot"),
    ],
    discountPercent: 0,
    tipPercent: 20,
    serviceChargePercent: 0,
    taxRate: 8.875,
    payments: [],
    createdAt: minutesAgo(31),
    updatedAt: minutesAgo(2),
  },
  {
    id: "order-103",
    number: "103",
    tableId: "t-4",
    tableName: "Table 4",
    areaName: "Dining Room",
    guestCount: 4,
    serverId: "staff-2",
    serverName: "Alex Rivera",
    status: "paid",
    items: [
      orderItem("oi-103-a", "item-salmon", 2, "served"),
      orderItem("oi-103-b", "item-noodles", 1, "served"),
      orderItem("oi-103-c", "item-cheesecake", 2, "served"),
    ],
    discountPercent: 10,
    tipPercent: 20,
    serviceChargePercent: 0,
    taxRate: 8.875,
    payments: [{ id: "pay-1", method: "Card", amount: 113.81, paidAt: minutesAgo(6) }],
    createdAt: minutesAgo(78),
    updatedAt: minutesAgo(6),
  },
];

export const defaultSettings: Settings = {
  taxRate: 8.875,
  serviceChargePercent: 3,
  defaultTipPercent: 18,
  managerPin: "2468",
  currency: "USD",
  darkMode: false,
  receiptFooter: "Thank you. Service should feel effortless.",
  autoSendBarItems: true,
};
