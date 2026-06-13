"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/order-flow/icons";
import {
  areas as seedAreas,
  categories as seedCategories,
  defaultSettings,
  defaultStoreConfig,
  location,
  menuItems as seedMenuItems,
  orders as seedOrders,
  staff as seedStaff,
  tables as seedTables,
} from "@/lib/sample-data";
import { compactTime, itemTotal, makeId, money, orderTotals, shortDate } from "@/lib/order-math";
import type {
  BusinessType,
  FulfillmentStation,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  PageKey,
  Reservation,
  Settings,
  Staff,
  StoreConfig,
  TableRoom,
  VoiceParseResult,
} from "@/types/order-flow";

type Toast = { id: string; message: string; tone: "success" | "warning" | "info" };
type Modal = "voice" | "pin" | "receipt" | "split" | null;

const nav: Array<{ key: PageKey; icon: IconName }> = [
  { key: "dashboard", icon: "dashboard" },
  { key: "orders", icon: "orders" },
  { key: "kitchen", icon: "kitchen" },
  { key: "bar", icon: "bar" },
  { key: "reservations", icon: "history" },
  { key: "billing", icon: "receipt" },
  { key: "manager", icon: "manager" },
  { key: "menu", icon: "menu" },
  { key: "areas", icon: "areas" },
  { key: "staff", icon: "staff" },
  { key: "history", icon: "history" },
  { key: "settings", icon: "settings" },
];

const storeStorageKey = "order-flow-store-v2";

const businessTypes: BusinessType[] = ["Restaurant", "Cafe", "Bar", "Karaoke", "Lounge", "Private Rooms", "Table Service", "Counter Service", "Custom"];

const entityLabelOptions = ["Tables", "Rooms", "Booths", "Sections", "Tabs", "Lanes", "Stations"];

const statusFlow: OrderStatus[] = ["draft", "sent", "preparing", "ready", "served", "paid"];

function storePreset(type: BusinessType, current: StoreConfig = defaultStoreConfig): StoreConfig {
  const base = { ...current, businessType: type, navigation: { ...current.navigation } };
  if (type === "Karaoke" || type === "Private Rooms") {
    return {
      ...base,
      entitySingular: "Room",
      entityPlural: "Rooms",
      orderName: "Room Order",
      packagesEnabled: true,
      reservationsEnabled: true,
      tabOrdersEnabled: true,
      toGoEnabled: false,
      allowedOrderModes: ["Rooms", "Tabs"],
      floorSections: ["Private Rooms", "Bar", "Service"],
      navigation: { ...base.navigation, dashboard: "Home", orders: "Order", areas: "Rooms", reservations: "Reservations", billing: "Billing" },
    };
  }
  if (type === "Bar" || type === "Cafe" || type === "Counter Service") {
    return {
      ...base,
      entitySingular: type === "Counter Service" ? "Station" : "Tab",
      entityPlural: type === "Counter Service" ? "Stations" : "Tabs",
      orderName: type === "Cafe" ? "Cafe Order" : "Tab",
      packagesEnabled: false,
      reservationsEnabled: type !== "Counter Service",
      tabOrdersEnabled: true,
      toGoEnabled: true,
      allowedOrderModes: ["Tabs", "Tables", "To-Go"],
      floorSections: ["Counter", "Bar", "Tables", "To-Go"],
      navigation: { ...base.navigation, areas: type === "Counter Service" ? "Stations" : "Tabs", reservations: "Reservations" },
    };
  }
  return {
    ...base,
    entitySingular: "Table",
    entityPlural: "Tables",
    orderName: "Order",
    packagesEnabled: type === "Lounge",
    reservationsEnabled: true,
    tabOrdersEnabled: true,
    toGoEnabled: type === "Restaurant" || type === "Table Service",
    allowedOrderModes: ["Tables", "To-Go"],
    floorSections: ["Dining Room", "Bar", "Patio", "Counter"],
    navigation: { ...base.navigation, areas: "Tables", reservations: "Reservations" },
  };
}

function loadStoreConfig(): StoreConfig {
  if (typeof window === "undefined") return defaultStoreConfig;
  try {
    const saved = window.localStorage.getItem(storeStorageKey);
    if (!saved) return defaultStoreConfig;
    const parsed = JSON.parse(saved) as Partial<StoreConfig>;
    return {
      ...defaultStoreConfig,
      ...parsed,
      navigation: { ...defaultStoreConfig.navigation, ...parsed.navigation },
      stationLabels: { ...defaultStoreConfig.stationLabels, ...parsed.stationLabels },
      tableStatusLabels: { ...defaultStoreConfig.tableStatusLabels, ...parsed.tableStatusLabels },
      orderStatusLabels: { ...defaultStoreConfig.orderStatusLabels, ...parsed.orderStatusLabels },
      permissions: { ...defaultStoreConfig.permissions, ...parsed.permissions },
      specials: parsed.specials ?? defaultStoreConfig.specials,
    };
  } catch {
    return defaultStoreConfig;
  }
}

function makePresetTables(type: BusinessType, config = storePreset(type)): TableRoom[] {
  if (type === "Karaoke" || type === "Private Rooms") {
    return [1, 2, 3, 4, 5, 6].map((number) => ({ id: `room-${number}`, areaId: "area-rooms", name: `Room ${number}`, seats: number <= 2 ? 6 : 10, status: number === 1 ? "ordering" : "open" }));
  }
  if (type === "Bar" || type === "Cafe" || type === "Counter Service") {
    return [
      { id: "tab-1", areaId: "area-bar", name: "Tab 1", seats: 1, status: "ordering" },
      { id: "tab-2", areaId: "area-bar", name: "Tab 2", seats: 1, status: "open" },
      { id: "table-1", areaId: "area-main", name: "Table 1", seats: 2, status: "open" },
      { id: "togo-1", areaId: "area-counter", name: "To-Go 1", seats: 0, status: "open" },
    ];
  }
  return [1, 2, 3, 4, 5, 6].map((number) => ({ id: `table-${number}`, areaId: "area-main", name: `${config.entitySingular} ${number}`, seats: number <= 2 ? 2 : 4, status: number === 1 ? "seated" : "open" }));
}

function makeReservation(entity: TableRoom): Reservation {
  return {
    id: makeId("reservation"),
    guestName: "Walk-in guest",
    entityId: entity.id,
    entityName: entity.name,
    partySize: Math.max(entity.seats, 1),
    startsAt: new Date(Date.now() + 60 * 60_000).toISOString().slice(0, 16),
    status: "Booked",
    notes: "Owner-editable reservation",
  };
}


function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function createOrderItem(menuItem: MenuItem, note = ""): OrderItem {
  return {
    id: makeId("item"),
    menuItemId: menuItem.id,
    name: menuItem.name,
    price: menuItem.price,
    quantity: 1,
    station: menuItem.station,
    modifiers: menuItem.modifierGroups?.[0]?.options.slice(0, 1) ?? [],
    notes: note,
    status: "queued",
  };
}

function parseVoiceOrder(input: string): VoiceParseResult {
  const text = input.toLowerCase();
  const result: VoiceParseResult = {
    tableName: text.includes("room 5") ? "Room 5" : undefined,
    items: [],
    confidence: "typed-demo",
    warnings: [],
  };

  const rules = [
    { aliases: ["lychee soju", "lychee sojus"], id: "item-lychee-soju", name: "Lychee Soju" },
    { aliases: ["coke", "cokes"], id: "item-coke", name: "Coke" },
    { aliases: ["fries", "fry"], id: "item-fries", name: "Fries" },
    { aliases: ["wings"], id: "item-wings", name: "Korean Wings" },
    { aliases: ["espresso martini"], id: "item-espresso-martini", name: "Espresso Martini" },
  ];

  for (const rule of rules) {
    if (rule.aliases.some((alias) => text.includes(alias))) {
      const quantity =
        text.includes(`two ${rule.aliases[0]}`) || text.includes(`2 ${rule.aliases[0]}`)
          ? 2
          : text.includes(`three ${rule.aliases[0]}`) || text.includes(`3 ${rule.aliases[0]}`)
            ? 3
            : 1;
      result.items.push({
        menuItemId: rule.id,
        name: rule.name,
        quantity,
        notes: rule.id === "item-fries" && text.includes("no salt") ? "No salt" : undefined,
      });
    }
  }

  if (!result.tableName) result.warnings.push("No exact room or table found. Review assignment before sending.");
  if (result.items.length === 0) result.warnings.push("No menu items matched. Try naming items from the menu.");

  return result;
}

export function OrderFlowApp() {
  const [activePage, setActivePage] = useState<PageKey>("orders");
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => loadStoreConfig());
  const [orders, setOrders] = useState<Order[]>(seedOrders);
  const [tables, setTables] = useState<TableRoom[]>(seedTables);
  const [categories, setCategories] = useState<MenuCategory[]>(seedCategories);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(seedMenuItems);
  const [staff, setStaff] = useState<Staff[]>(seedStaff);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [selectedTableId, setSelectedTableId] = useState(seedTables[0]?.id ?? "table-1");
  const [reservations, setReservations] = useState<Reservation[]>(() => [makeReservation(seedTables[0])]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [draftOrderId, setDraftOrderId] = useState("order-draft");
  const [modal, setModal] = useState<Modal>(null);
  const [pin, setPin] = useState("");
  const [voidTarget, setVoidTarget] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState("Table 1 wants two lychee sojus, one coke, and fries with no salt.");
  const [voiceResult, setVoiceResult] = useState<VoiceParseResult | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    window.localStorage.setItem(storeStorageKey, JSON.stringify(storeConfig));
  }, [storeConfig]);

  const selectedTable = tables.find((table) => table.id === selectedTableId) ?? tables[0];
  const draftOrder = orders.find((order) => order.id === draftOrderId) ?? makeDraftOrder(selectedTable);
  const stationLabels = storeConfig.stationLabels;

  const visibleMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" ||
        (selectedCategory === "favorites" && item.favorite) ||
        item.categoryId === selectedCategory;
      const matchesSearch = `${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [menuItems, search, selectedCategory]);

  const liveOrders = orders.filter((order) => order.status !== "paid" && order.status !== "cancelled");
  const totals = orderTotals(draftOrder);
  const themedStyle = { "--brand-primary": storeConfig.primaryColor, "--brand-accent": storeConfig.accentColor } as React.CSSProperties;

  function makeDraftOrder(table: TableRoom): Order {
    const area = seedAreas.find((item) => item.id === table.areaId);
    return {
      id: "order-draft",
      number: "Draft",
      tableId: table.id,
      tableName: table.name,
      areaName: area?.name ?? "Service",
      guestCount: Math.max(table.seats, 1),
      serverId: "staff-2",
      serverName: "Alex Rivera",
      status: "draft",
      items: [],
      discountPercent: 0,
      tipPercent: settings.defaultTipPercent,
      serviceChargePercent: settings.serviceChargePercent,
      taxRate: settings.taxRate,
      payments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  function notify(message: string, tone: Toast["tone"] = "info") {
    const id = makeId("toast");
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3200);
  }

  function upsertDraft(next: Order) {
    setDraftOrderId(next.id);
    setOrders((current) => {
      const exists = current.some((order) => order.id === next.id);
      return exists ? current.map((order) => (order.id === next.id ? next : order)) : [next, ...current];
    });
  }

  function selectTable(tableId: string) {
    const table = tables.find((item) => item.id === tableId);
    if (!table) return;
    setSelectedTableId(tableId);
    const existing = orders.find((order) => order.tableId === tableId && order.status !== "paid" && order.status !== "cancelled");
    if (existing) {
      setDraftOrderId(existing.id);
      notify(`Loaded ${existing.tableName} ${storeConfig.orderName.toLowerCase()}`, "info");
    } else {
      const next = makeDraftOrder(table);
      upsertDraft(next);
      notify(`Started ${storeConfig.orderName.toLowerCase()} for ${table.name}`, "success");
    }
  }

  function addItem(menuItem: MenuItem, note = "") {
    const base = orders.find((order) => order.id === draftOrderId) ?? makeDraftOrder(selectedTable);
    const existing = base.items.find(
      (item) => item.menuItemId === menuItem.id && item.notes === note && item.status === "queued",
    );
    const nextItems = existing
      ? base.items.map((item) => (item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item))
      : [...base.items, createOrderItem(menuItem, note)];
    upsertDraft({ ...base, items: nextItems, updatedAt: new Date().toISOString() });
    notify(`${menuItem.name} added`, "success");
  }

  function updateItem(itemId: string, patch: Partial<OrderItem>) {
    upsertDraft({
      ...draftOrder,
      items: draftOrder.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
      updatedAt: new Date().toISOString(),
    });
  }

  function sendOrder() {
    if (draftOrder.items.filter((item) => item.status !== "voided").length === 0) {
      notify("Add at least one item before sending.", "warning");
      return;
    }
    upsertDraft({
      ...draftOrder,
      number: draftOrder.number === "Draft" ? String(104 + orders.length) : draftOrder.number,
      status: "sent",
      items: draftOrder.items.map((item) => (item.status === "queued" ? { ...item, status: "sent" } : item)),
      updatedAt: new Date().toISOString(),
    });
    setTables((current) => current.map((table) => (table.id === draftOrder.tableId ? { ...table, status: "ordering" } : table)));
    notify(`${storeConfig.orderName} sent to ${stationLabels.kitchen} and ${stationLabels.bar}.`, "success");
  }

  function changeOrderStatus(orderId: string, status: OrderStatus) {
    setOrders((current) =>
      current.map((order) => (order.id === orderId ? { ...order, status, updatedAt: new Date().toISOString() } : order)),
    );
    notify(`${storeConfig.orderName} marked ${storeConfig.orderStatusLabels[status]}.`, "success");
  }

  function changeTicketItem(itemId: string, status: OrderItem["status"]) {
    setOrders((current) =>
      current.map((order) => ({
        ...order,
        items: order.items.map((item) => (item.id === itemId ? { ...item, status } : item)),
        updatedAt: new Date().toISOString(),
      })),
    );
    notify(`Ticket item marked ${status}.`, "success");
  }

  function approveVoid() {
    if (pin !== settings.managerPin) {
      notify("Manager PIN did not match.", "warning");
      return;
    }
    if (voidTarget) {
      updateItem(voidTarget, { status: "voided", voidReason: "Manager approved void" });
      notify("Item voided with manager approval.", "success");
    }
    setPin("");
    setVoidTarget(null);
    setModal(null);
  }

  function applyVoiceOrder() {
    if (!voiceResult) return;
    const matchedTable = tables.find((table) => table.name.toLowerCase() === voiceResult.tableName?.toLowerCase());
    if (matchedTable) selectTable(matchedTable.id);
    const tableForOrder = matchedTable ?? selectedTable;
    let next = orders.find((order) => order.tableId === tableForOrder.id && order.status !== "paid" && order.status !== "cancelled") ?? makeDraftOrder(tableForOrder);
    for (const parsedItem of voiceResult.items) {
      const menuItem = menuItems.find((item) => item.id === parsedItem.menuItemId);
      if (menuItem) {
        const orderItem = createOrderItem(menuItem, parsedItem.notes);
        orderItem.quantity = parsedItem.quantity;
        next = { ...next, items: [...next.items, orderItem], updatedAt: new Date().toISOString() };
      }
    }
    upsertDraft(next);
    setModal(null);
    notify("Voice order reviewed and added.", "success");
  }

  function applyBusinessType(type: BusinessType) {
    const nextConfig = storePreset(type, storeConfig);
    const nextTables = makePresetTables(type, nextConfig);
    setStoreConfig(nextConfig);
    setTables(nextTables);
    setSelectedTableId(nextTables[0]?.id ?? selectedTableId);
    setReservations([makeReservation(nextTables[0] ?? tables[0])]);
    notify(`${type} defaults applied. You can still edit every label and setting.`, "success");
  }

  function updateStoreConfig(patch: Partial<StoreConfig>) {
    setStoreConfig((current) => ({ ...current, ...patch }));
  }

  const pageTitle = storeConfig.navigation[activePage] ?? "Order Flow";

  return (
    <div className={cx("min-h-screen", settings.darkMode ? "dark bg-zinc-950" : "bg-slate-100")} style={themedStyle}>
      <div className="flex min-h-screen text-slate-950 dark:text-slate-100">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col bg-zinc-950 p-4 text-white lg:flex">
          <Brand config={storeConfig} />
          <nav className="mt-6 space-y-1">
            {nav.map((item) => (
              <NavButton key={item.key} item={item} label={storeConfig.navigation[item.key]} active={activePage === item.key} onClick={() => setActivePage(item.key)} />
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-200">Live floor</p>
            <p className="mt-2 text-3xl font-semibold">{liveOrders.length}</p>
            <p className="text-sm text-zinc-400">active {storeConfig.orderName.toLowerCase()}s across {storeConfig.floorSections.length} service zones</p>
          </div>
        </aside>

        <main className="flex min-h-screen w-full flex-col lg:pl-72">
          <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-zinc-950/85 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-600 dark:text-teal-300">{storeConfig.businessName} · {location.name}</p>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{pageTitle}</h1>
              </div>
              <div className="flex items-center gap-2">
                <button className="btn secondary" onClick={() => setModal("voice")}>
                  <Icon name="mic" className="size-4" />
                  Voice order
                </button>
                <button className="icon-btn" aria-label="Toggle theme" onClick={() => setSettings((s) => ({ ...s, darkMode: !s.darkMode }))}>
                  <Icon name={settings.darkMode ? "sun" : "moon"} className="size-5" />
                </button>
              </div>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {nav.map((item) => (
                <button className={cx("mobile-tab", activePage === item.key && "mobile-tab-active")} key={item.key} onClick={() => setActivePage(item.key)}>
                  <Icon name={item.icon} className="size-4" />
                  {storeConfig.navigation[item.key]}
                </button>
              ))}
            </div>
          </header>

          <section className="flex-1 p-4 pb-28 sm:p-6">
            {activePage === "dashboard" && <Dashboard orders={orders} tables={tables} config={storeConfig} />}
            {activePage === "orders" && (
              <TakeOrders
                draftOrder={draftOrder}
                selectedCategory={selectedCategory}
                selectedTableId={selectedTableId}
                search={search}
                settings={settings}
                config={storeConfig}
                tables={tables}
                categories={categories}
                menuItems={visibleMenuItems}
                setSearch={setSearch}
                setSelectedCategory={setSelectedCategory}
                selectTable={selectTable}
                addItem={addItem}
                updateItem={updateItem}
                sendOrder={sendOrder}
                openVoid={(id) => {
                  setVoidTarget(id);
                  setModal("pin");
                }}
                setDraftOrder={(order) => upsertDraft(order)}
                openReceipt={() => setModal("receipt")}
                openSplit={() => setModal("split")}
              />
            )}
            {activePage === "kitchen" && <TicketBoard station="kitchen" config={storeConfig} orders={liveOrders} changeItem={changeTicketItem} />}
            {activePage === "bar" && <TicketBoard station="bar" config={storeConfig} orders={liveOrders} changeItem={changeTicketItem} />}
            {activePage === "manager" && <ManagerView orders={orders} config={storeConfig} changeOrderStatus={changeOrderStatus} openReceipt={() => setModal("receipt")} />}
            {activePage === "menu" && <MenuEditor categories={categories} menuItems={menuItems} setCategories={setCategories} setMenuItems={setMenuItems} stationLabels={stationLabels} />}
            {activePage === "areas" && <AreasView config={storeConfig} tables={tables} setTables={setTables} />}
            {activePage === "reservations" && <ReservationsView config={storeConfig} reservations={reservations} setReservations={setReservations} tables={tables} />}
            {activePage === "billing" && <BillingView orders={orders} settings={settings} setSettings={setSettings} />}
            {activePage === "staff" && <StaffView staff={staff} config={storeConfig} setStaff={setStaff} />}
            {activePage === "history" && <HistoryView orders={orders} config={storeConfig} />}
            {activePage === "settings" && (
              <SettingsView
                applyBusinessType={applyBusinessType}
                categories={categories}
                config={storeConfig}
                menuItems={menuItems}
                settings={settings}
                staff={staff}
                tables={tables}
                setCategories={setCategories}
                setConfig={updateStoreConfig}
                setMenuItems={setMenuItems}
                setSettings={setSettings}
                setStaff={setStaff}
                setTables={setTables}
              />
            )}
          </section>
        </main>
      </div>

      {activePage === "orders" && (
        <div className="fixed inset-x-3 bottom-3 z-30 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-white/10 dark:bg-zinc-900 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Current {storeConfig.orderName.toLowerCase()}</p>
              <p className="font-semibold">{draftOrder.items.length} items · {money(totals.total)}</p>
            </div>
            <button className="btn primary" onClick={sendOrder}>
              <Icon name="send" className="size-4" />
              Send
            </button>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} />
      {modal === "voice" && <VoiceModal value={voiceText} result={voiceResult} onChange={setVoiceText} onParse={() => setVoiceResult(parseVoiceOrder(voiceText))} onClose={() => setModal(null)} onApply={applyVoiceOrder} />}
      {modal === "pin" && (
        <ModalShell title="Manager approval" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-600 dark:text-slate-300">Enter manager PIN to void this item. Demo PIN: 2468.</p>
          <input className="field mt-4" type="password" value={pin} onChange={(event) => setPin(event.target.value)} placeholder="PIN" />
          <button className="btn danger mt-4 w-full" onClick={approveVoid}>Void item</button>
        </ModalShell>
      )}
      {modal === "receipt" && <ReceiptModal config={storeConfig} order={draftOrder} settings={settings} onClose={() => setModal(null)} />}
      {modal === "split" && <SplitModal order={draftOrder} config={storeConfig} onClose={() => setModal(null)} />}
    </div>
  );
}

function Brand({ config }: { config: StoreConfig }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-11 place-items-center rounded-xl text-white" style={{ background: config.primaryColor }}>
        <span className="text-sm font-black">{config.logoText}</span>
      </div>
      <div>
        <p className="text-xl font-semibold tracking-tight">{config.businessName}</p>
        <p className="text-xs text-zinc-400">{config.businessType} command center</p>
      </div>
    </div>
  );
}

function NavButton({
  active,
  item,
  label,
  onClick,
}: {
  active: boolean;
  item: { key: PageKey; icon: IconName };
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={cx("nav-button", active && "nav-button-active")} onClick={onClick}>
      <Icon name={item.icon} className="size-5" />
      {label}
    </button>
  );
}

function Dashboard({ orders, tables, config }: { orders: Order[]; tables: TableRoom[]; config: StoreConfig }) {
  const active = orders.filter((order) => order.status !== "paid" && order.status !== "cancelled");
  const sales = orders.reduce((sum, order) => sum + orderTotals(order).total, 0);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-4">
        <Metric label="Open orders" value={String(active.length)} helper={`Across ${config.entityPlural.toLowerCase()} and service zones`} />
        <Metric label="Today sales" value={money(sales)} helper="Demo local data" />
        <Metric label="Needs help" value={String(tables.filter((table) => table.status === "needs-help").length)} helper={config.entityPlural} />
        <Metric label="Avg ticket" value={money(sales / Math.max(orders.length, 1))} helper="Before backend sync" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
        <Panel title="Service pulse">
          <div className="space-y-3">
            {active.map((order) => (
              <div className="row-card" key={order.id}>
                <div>
                  <p className="font-semibold">{order.tableName} · #{order.number}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{order.items.length} items · {order.serverName}</p>
                </div>
                <StatusBadge status={order.status} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Floor map">
          <div className="grid grid-cols-2 gap-3">
            {tables.slice(0, 8).map((table) => (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" key={table.id}>
                <p className="font-semibold">{table.name}</p>
                <p className="text-sm capitalize text-slate-500 dark:text-slate-400">{config.tableStatusLabels[table.status]}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function TakeOrders(props: {
  draftOrder: Order;
  selectedCategory: string;
  selectedTableId: string;
  search: string;
  settings: Settings;
  config: StoreConfig;
  tables: TableRoom[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  setSearch: (value: string) => void;
  setSelectedCategory: (value: string) => void;
  selectTable: (value: string) => void;
  addItem: (item: MenuItem) => void;
  updateItem: (id: string, patch: Partial<OrderItem>) => void;
  sendOrder: () => void;
  openVoid: (id: string) => void;
  setDraftOrder: (order: Order) => void;
  openReceipt: () => void;
  openSplit: () => void;
}) {
  const totals = orderTotals(props.draftOrder);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="space-y-5">
        <Panel title={`Assign ${props.config.entitySingular.toLowerCase()}, area, or tab`}>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {props.tables.map((table) => (
              <button
                className={cx("table-chip", props.selectedTableId === table.id && "table-chip-active")}
                key={table.id}
                onClick={() => props.selectTable(table.id)}
              >
                <span className="font-semibold">{table.name}</span>
                <span className="text-xs capitalize opacity-70">{props.config.tableStatusLabels[table.status]}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title={`Fast ${props.config.navigation.menu.toLowerCase()} entry`}>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input className="field pl-10" value={props.search} onChange={(event) => props.setSearch(event.target.value)} placeholder="Search menu, modifiers, favorites..." />
            </div>
            <div className="flex gap-2 overflow-x-auto">
              <CategoryButton active={props.selectedCategory === "all"} onClick={() => props.setSelectedCategory("all")} label="All" />
              <CategoryButton active={props.selectedCategory === "favorites"} onClick={() => props.setSelectedCategory("favorites")} label="Favorites" />
              {props.categories.map((category) => (
                <CategoryButton
                  key={category.id}
                  active={props.selectedCategory === category.id}
                  onClick={() => props.setSelectedCategory(category.id)}
                  label={category.name}
                />
              ))}
            </div>
          </div>
          {props.menuItems.length === 0 ? (
            <EmptyState title="No menu items found" body="Try a different category or search term." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {props.menuItems.map((item) => (
                <button className="menu-card" key={item.id} onClick={() => props.addItem(item)} disabled={item.available === false}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{item.description}</p>
                    </div>
                    <span className="text-sm font-semibold">{money(item.price)}</span>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className={cx("station-pill", `station-${item.station}`)}>{props.config.stationLabels[item.station]}</span>
                    {item.favorite && <span className="text-xs font-semibold text-amber-600">Favorite</span>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <aside className="hidden xl:block">
        <div className="sticky top-28">
          <OrderPanel
            order={props.draftOrder}
            config={props.config}
            totals={totals}
            updateItem={props.updateItem}
            sendOrder={props.sendOrder}
            openVoid={props.openVoid}
            setDraftOrder={props.setDraftOrder}
            openReceipt={props.openReceipt}
            openSplit={props.openSplit}
          />
        </div>
      </aside>
      <div className="xl:hidden">
        <OrderPanel
          order={props.draftOrder}
          config={props.config}
          totals={totals}
          updateItem={props.updateItem}
          sendOrder={props.sendOrder}
          openVoid={props.openVoid}
          setDraftOrder={props.setDraftOrder}
          openReceipt={props.openReceipt}
          openSplit={props.openSplit}
        />
      </div>
    </div>
  );
}

function OrderPanel({
  order,
  config,
  totals,
  updateItem,
  sendOrder,
  openVoid,
  setDraftOrder,
  openReceipt,
  openSplit,
}: {
  order: Order;
  config: StoreConfig;
  totals: ReturnType<typeof orderTotals>;
  updateItem: (id: string, patch: Partial<OrderItem>) => void;
  sendOrder: () => void;
  openVoid: (id: string) => void;
  setDraftOrder: (order: Order) => void;
  openReceipt: () => void;
  openSplit: () => void;
}) {
  return (
    <Panel title={`${order.tableName} order`}>
      <div className="mb-3 flex items-center justify-between">
        <StatusBadge status={order.status} />
        <span className="text-sm text-slate-500 dark:text-slate-400">#{order.number}</span>
      </div>
      <div className="max-h-[42vh] space-y-3 overflow-auto pr-1">
        {order.items.length === 0 ? (
          <EmptyState title="Cart is empty" body="Tap menu items to build this order." />
        ) : (
          order.items.map((item) => (
            <div className={cx("rounded-xl border p-3", item.status === "voided" ? "border-red-200 bg-red-50 text-red-900 dark:border-red-400/30 dark:bg-red-950/30 dark:text-red-100" : "border-slate-200 bg-white dark:border-white/10 dark:bg-white/5")} key={item.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{config.stationLabels[item.station]} · {item.status}</p>
                </div>
                <p className="font-semibold">{money(itemTotal(item))}</p>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button className="icon-btn small" onClick={() => updateItem(item.id, { quantity: Math.max(1, item.quantity - 1) })}>
                  <Icon name="minus" className="size-4" />
                </button>
                <span className="w-8 text-center font-semibold">{item.quantity}</span>
                <button className="icon-btn small" onClick={() => updateItem(item.id, { quantity: item.quantity + 1 })}>
                  <Icon name="plus" className="size-4" />
                </button>
                <button className="ml-auto icon-btn small" onClick={() => openVoid(item.id)}>
                  <Icon name="trash" className="size-4" />
                </button>
              </div>
              <input
                className="field mt-3 text-sm"
                value={item.notes ?? ""}
                onChange={(event) => updateItem(item.id, { notes: event.target.value })}
                placeholder="Item notes, modifiers, allergies..."
              />
            </div>
          ))
        )}
      </div>
      <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-white/10">
        <TotalRow label="Subtotal" value={money(totals.subtotal)} />
        <EditablePercent label="Discount" value={order.discountPercent} onChange={(discountPercent) => setDraftOrder({ ...order, discountPercent })} />
        <EditablePercent label="Tax" value={order.taxRate} onChange={(taxRate) => setDraftOrder({ ...order, taxRate })} />
        <EditablePercent label="Service" value={order.serviceChargePercent} onChange={(serviceChargePercent) => setDraftOrder({ ...order, serviceChargePercent })} />
        <EditablePercent label="Tip" value={order.tipPercent} onChange={(tipPercent) => setDraftOrder({ ...order, tipPercent })} />
        <TotalRow label="Total" value={money(totals.total)} strong />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button className="btn primary col-span-2" onClick={sendOrder}>
          <Icon name="send" className="size-4" />
          Send tickets
        </button>
        <button className="btn secondary" onClick={openSplit}>
          <Icon name="split" className="size-4" />
          Split
        </button>
        <button className="btn secondary" onClick={openReceipt}>
          <Icon name="receipt" className="size-4" />
          Receipt
        </button>
      </div>
    </Panel>
  );
}

function TicketBoard({
  station,
  config,
  orders,
  changeItem,
}: {
  station: FulfillmentStation;
  config: StoreConfig;
  orders: Order[];
  changeItem: (itemId: string, status: OrderItem["status"]) => void;
}) {
  const tickets = orders
    .map((order) => ({ ...order, items: order.items.filter((item) => item.station === station && item.status !== "voided") }))
    .filter((order) => order.items.length > 0);
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      {tickets.length === 0 ? (
        <EmptyState title={`No ${config.stationLabels[station].toLowerCase()} tickets`} body="New sent orders will appear here." />
      ) : (
        tickets.map((order) => (
          <Panel title={`${order.tableName} · ${config.orderName} #${order.number}`} key={order.id}>
            <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">Sent {compactTime(order.updatedAt)} · {order.serverName}</p>
            <div className="space-y-3">
              {order.items.map((item) => (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" key={item.id}>
                  <div className="flex justify-between gap-3">
                    <p className="font-semibold">{item.quantity}x {item.name}</p>
                    <span className="text-xs uppercase text-slate-500">{item.status}</span>
                  </div>
                  {item.notes && <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">{item.notes}</p>}
                  <div className="mt-3 flex gap-2">
                    {(["preparing", "ready", "served"] as OrderItem["status"][]).map((status) => (
                      <button className="btn compact secondary" key={status} onClick={() => changeItem(item.id, status)}>
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}

function ManagerView({
  orders,
  config,
  changeOrderStatus,
  openReceipt,
}: {
  orders: Order[];
  config: StoreConfig;
  changeOrderStatus: (orderId: string, status: OrderStatus) => void;
  openReceipt: () => void;
}) {
  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <Panel title={`${order.tableName} · ${config.orderName} #${order.number}`} key={order.id}>
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{order.areaName} · {order.serverName} · {shortDate(order.createdAt)}</p>
              <p className="mt-2 text-xl font-semibold">{money(orderTotals(order).total)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {statusFlow.map((status) => (
                <button className="btn compact secondary" key={status} onClick={() => changeOrderStatus(order.id, status)}>
                  {status}
                </button>
              ))}
              <button className="btn compact primary" onClick={openReceipt}>Receipt</button>
            </div>
          </div>
        </Panel>
      ))}
    </div>
  );
}

type MenuEditorTab = "manual" | "scan" | "translate";

type DraftMenuItem = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  station: FulfillmentStation;
  variantsText: string;
  addOnsText: string;
  ingredientsText: string;
  notes: string;
};

type ImportedMenuFile = {
  name: string;
  dataUrl: string;
  type: string;
  size: number;
};

const blankDraftMenuItem = (categoryId: string): DraftMenuItem => ({
  categoryId,
  name: "",
  description: "",
  price: "",
  station: "kitchen",
  variantsText: "",
  addOnsText: "",
  ingredientsText: "",
  notes: "",
});

function parseMoneyValue(value: string) {
  const parsed = Number(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseOptionLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const priceMatch = line.match(/\$?([0-9]+(?:\.[0-9]{1,2})?)\s*$/);
      const price = priceMatch ? Number(priceMatch[1]) : 0;
      const name = priceMatch ? line.slice(0, priceMatch.index).replace(/[-–—:,]+$/, "").trim() : line;
      return { id: makeId("mod"), name: name || line, price };
    });
}

function draftToMenuItem(draft: DraftMenuItem): MenuItem {
  const ingredients = draft.ingredientsText
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
  const details = [draft.description.trim(), ingredients.length ? `Ingredients: ${ingredients.join(", ")}` : "", draft.notes.trim()]
    .filter(Boolean)
    .join(" · ");
  const variants = parseOptionLines(draft.variantsText);
  const addOns = parseOptionLines(draft.addOnsText);

  return {
    id: draft.id ?? makeId("item"),
    categoryId: draft.categoryId,
    name: draft.name.trim(),
    description: details,
    price: parseMoneyValue(draft.price),
    station: draft.station,
    available: true,
    modifierGroups: [
      variants.length ? { id: makeId("group"), name: "Variants / sub-options", options: variants } : null,
      addOns.length ? { id: makeId("group"), name: "Add-ons & modifications", multi: true, options: addOns } : null,
    ].filter(Boolean) as MenuItem["modifierGroups"],
  };
}

function menuItemToDraft(item: MenuItem): DraftMenuItem {
  const variants = item.modifierGroups?.find((group) => group.name.toLowerCase().includes("variant"));
  const addOns = item.modifierGroups?.find((group) => group.name.toLowerCase().includes("add"));

  return {
    id: item.id,
    categoryId: item.categoryId,
    name: item.name,
    description: item.description.replace(/ · Ingredients:.*$/, ""),
    price: String(item.price),
    station: item.station,
    variantsText: variants?.options.map((option) => `${option.name} ${money(option.price)}`).join("\n") ?? "",
    addOnsText: addOns?.options.map((option) => `${option.name} ${money(option.price)}`).join("\n") ?? "",
    ingredientsText: item.description.match(/Ingredients: ([^·]+)/)?.[1] ?? "",
    notes: "",
  };
}

function parseMenuTextToDrafts(input: string, categoryId: string, station: FulfillmentStation): DraftMenuItem[] {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const priceMatch = line.match(/\$?([0-9]+(?:\.[0-9]{1,2})?)\s*$/);
      const price = priceMatch?.[1] ?? "0";
      const withoutPrice = priceMatch ? line.slice(0, priceMatch.index).trim() : line;
      const [rawName, ...descriptionParts] = withoutPrice.split(/\s[-–—]\s|:/);
      return {
        ...blankDraftMenuItem(categoryId),
        name: rawName.trim(),
        description: descriptionParts.join(" - ").trim(),
        price,
        station,
      };
    })
    .filter((item) => item.name.length > 0);
}

function MenuEditor({
  categories,
  menuItems,
  setCategories,
  setMenuItems,
  stationLabels,
}: {
  categories: MenuCategory[];
  menuItems: MenuItem[];
  setCategories: (categories: MenuCategory[]) => void;
  setMenuItems: (items: MenuItem[]) => void;
  stationLabels: StoreConfig["stationLabels"];
}) {
  const [tab, setTab] = useState<MenuEditorTab>("manual");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [draft, setDraft] = useState<DraftMenuItem>(() => blankDraftMenuItem(categories[0]?.id ?? "cat-custom"));
  const [scanText, setScanText] = useState("Long Island Iced Tea - Vodka, gin, rum, tequila, triple sec, cola - $16\nDirty Shirley Temple - Vodka, grenadine, ginger ale - $13");
  const [scanCategoryId, setScanCategoryId] = useState(categories[0]?.id ?? "cat-custom");
  const [scanStation, setScanStation] = useState<FulfillmentStation>("bar");
  const [menuFile, setMenuFile] = useState<ImportedMenuFile | null>(null);
  const [translateLanguage, setTranslateLanguage] = useState("Spanish");

  const categoryCounts = useMemo(() => {
    return categories.map((category) => ({
      ...category,
      count: menuItems.filter((item) => item.categoryId === category.id).length,
    }));
  }, [categories, menuItems]);

  function saveDraftItem() {
    if (!draft.name.trim()) return;
    const nextItem = draftToMenuItem(draft);
    setMenuItems(menuItems.some((item) => item.id === nextItem.id) ? menuItems.map((item) => (item.id === nextItem.id ? nextItem : item)) : [nextItem, ...menuItems]);
    setDraft(blankDraftMenuItem(draft.categoryId));
  }

  function addCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    const nextCategory: MenuCategory = {
      id: makeId("cat"),
      name,
      station: "kitchen",
      color: "slate",
    };
    setCategories([...categories, nextCategory]);
    setNewCategoryName("");
    setDraft({ ...draft, categoryId: nextCategory.id });
    setScanCategoryId(nextCategory.id);
  }

  function importScannedItems() {
    const drafts = parseMenuTextToDrafts(scanText, scanCategoryId, scanStation);
    if (drafts.length === 0) return;
    setMenuItems([...drafts.map(draftToMenuItem), ...menuItems]);
  }

  function onMenuFileSelected(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setMenuFile({ name: file.name, dataUrl: String(reader.result), type: file.type, size: file.size });
    reader.readAsDataURL(file);
  }

  const exportText = menuItems
    .map((item) => `${item.name} — ${item.description || "No description"} — ${money(item.price)}`)
    .join("\n");

  return (
    <div className="space-y-5">
      <Panel title="Menu Editor">
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Manage categories, scan a photo of your current menu, and keep prices, ingredients, variants, add-ons, and modifiers editable.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {(["manual", "scan", "translate"] as MenuEditorTab[]).map((mode) => (
                <button className={cx("btn", tab === mode ? "primary" : "secondary")} key={mode} onClick={() => setTab(mode)}>
                  {mode === "manual" && "Manual"}
                  {mode === "scan" && "Scan Menu"}
                  {mode === "translate" && "Translate"}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950 dark:border-teal-400/30 dark:bg-teal-950/30 dark:text-teal-100">
            <p className="font-semibold">All editor tools unlocked</p>
            <p className="mt-1">Manual entry, image upload, category control, variants, add-ons, ingredients, availability, and translation prep are available in this preview.</p>
          </div>
        </div>
      </Panel>

      {tab === "manual" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <Panel title="Categories">
            <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <input className="field" value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} placeholder="New category name, e.g. Cocktails" />
              <button className="btn primary" onClick={addCategory}>
                <Icon name="plus" className="size-4" />
                Add Category
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {categoryCounts.map((category) => (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5" key={category.id}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold">{category.name}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">{category.count} items · {stationLabels[category.station]}</p>
                    </div>
                    <button className="btn compact secondary" onClick={() => setDraft({ ...blankDraftMenuItem(category.id), station: category.station })}>
                      <Icon name="plus" className="size-4" />
                      Item
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={draft.id ? "Edit item" : "Add item"}>
            <MenuItemDraftForm categories={categories} draft={draft} setDraft={setDraft} stationLabels={stationLabels} />
            <button className="btn primary mt-4 w-full" disabled={!draft.name.trim()} onClick={saveDraftItem}>
              {draft.id ? "Save item changes" : "Add item to menu"}
            </button>
          </Panel>
        </div>
      )}

      {tab === "scan" && (
        <div className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
          <Panel title="Upload current menu file">
            <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-teal-400 hover:bg-teal-50 dark:border-white/10 dark:bg-white/5 dark:hover:border-teal-300/60 dark:hover:bg-teal-950/20">
              <input className="sr-only" type="file" accept="image/*,application/pdf,.pdf" onChange={(event) => onMenuFileSelected(event.target.files?.[0])} />
              <span className="text-lg font-semibold">Tap to add menu picture or PDF</span>
              <span className="mt-2 block text-sm text-slate-500 dark:text-slate-400">JPG, PNG, phone screenshots, or PDF menus. The file stays in this browser preview.</span>
            </label>
            {menuFile ? (
              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
                <div className="border-b border-slate-200 p-3 text-sm dark:border-white/10">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{menuFile.name}</p>
                  <p className="text-slate-500 dark:text-slate-400">{menuFile.type || "Menu file"} · {(menuFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                {menuFile.type === "application/pdf" || menuFile.name.toLowerCase().endsWith(".pdf") ? (
                  <object className="h-96 w-full bg-slate-100" data={menuFile.dataUrl} type="application/pdf">
                    <div className="p-4 text-sm text-slate-600">
                      This browser cannot preview the PDF inline. The file was still uploaded for reference; open it from your device and paste menu lines into the importer.
                    </div>
                  </object>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt={`Uploaded menu ${menuFile.name}`} className="max-h-96 w-full object-contain bg-white" src={menuFile.dataUrl} />
                  </>
                )}
              </div>
            ) : (
              <EmptyState title="No menu file uploaded" body="Upload a picture or PDF so you can reference it while adding items." />
            )}
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/30 dark:text-amber-100">
              Automatic reading from an image or PDF requires OCR or an AI vision/document API key. This preview does not fake that. For now, upload the file for reference, paste the menu text below, and it will import real editable items.
            </div>
          </Panel>

          <Panel title="Import menu text into editable items">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Import category
                <select className="field mt-2" value={scanCategoryId} onChange={(event) => setScanCategoryId(event.target.value)}>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold">
                Station
                <select className="field mt-2" value={scanStation} onChange={(event) => setScanStation(event.target.value as FulfillmentStation)}>
                  {Object.entries(stationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
            </div>
            <label className="mt-4 block text-sm font-semibold">
              Paste menu lines
              <textarea className="field mt-2 min-h-44" value={scanText} onChange={(event) => setScanText(event.target.value)} />
            </label>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Best format: Item name - ingredients or description - $13. Each line becomes one editable menu item.</p>
            <button className="btn primary mt-4" onClick={importScannedItems}>
              <Icon name="plus" className="size-4" />
              Add scanned items
            </button>
          </Panel>
        </div>
      )}

      {tab === "translate" && (
        <Panel title="Translate menu prep">
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <div>
              <label className="text-sm font-semibold">
                Target language
                <select className="field mt-2" value={translateLanguage} onChange={(event) => setTranslateLanguage(event.target.value)}>
                  {['Spanish', 'Korean', 'Chinese', 'Japanese', 'Vietnamese', 'French'].map((language) => <option key={language}>{language}</option>)}
                </select>
              </label>
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/30 dark:text-amber-100">
                Real automatic translation needs a translation or AI API key. This section prepares the exact menu text to send once that service is connected.
              </div>
            </div>
            <textarea className="field min-h-80 font-mono text-sm" readOnly value={`Translate this restaurant menu to ${translateLanguage}:\n\n${exportText}`} />
          </div>
        </Panel>
      )}

      <Panel title="Current menu items">
        <div className="grid gap-3 lg:grid-cols-2">
          {menuItems.map((item) => (
            <div className="row-card" key={item.id}>
              <div>
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {money(item.price)} · {stationLabels[item.station]} · {item.modifierGroups?.map((group) => group.name).join(", ") || "No modifiers"}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button className="btn compact secondary" onClick={() => { setDraft(menuItemToDraft(item)); setTab("manual"); }}>Edit</button>
                <button
                  className={cx("btn compact", item.available === false ? "danger" : "secondary")}
                  onClick={() => setMenuItems(menuItems.map((menuItem) => (menuItem.id === item.id ? { ...menuItem, available: item.available === false } : menuItem)))}
                >
                  {item.available === false ? "Enable" : "Disable"}
                </button>
                <button className="btn compact danger" onClick={() => setMenuItems(menuItems.filter((menuItem) => menuItem.id !== item.id))}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function MenuItemDraftForm({
  categories,
  draft,
  setDraft,
  stationLabels,
}: {
  categories: MenuCategory[];
  draft: DraftMenuItem;
  setDraft: (draft: DraftMenuItem) => void;
  stationLabels: StoreConfig["stationLabels"];
}) {
  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold">
        Category
        <select className="field mt-2" value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">
        Item Name
        <input className="field mt-2" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Dirty Shirley Temple" />
      </label>
      <label className="block text-sm font-semibold">
        Description
        <textarea className="field mt-2 min-h-24" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Vodka, grenadine, ginger ale" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Base Price
          <input className="field mt-2" inputMode="decimal" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} placeholder="13" />
        </label>
        <label className="block text-sm font-semibold">
          Station
          <select className="field mt-2" value={draft.station} onChange={(event) => setDraft({ ...draft, station: event.target.value as FulfillmentStation })}>
            {Object.entries(stationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Ingredients
        <textarea className="field mt-2 min-h-20" value={draft.ingredientsText} onChange={(event) => setDraft({ ...draft, ingredientsText: event.target.value })} placeholder="Vodka, grenadine, ginger ale" />
      </label>
      <label className="block text-sm font-semibold">
        Variants / Sub-options
        <textarea className="field mt-2 min-h-20" value={draft.variantsText} onChange={(event) => setDraft({ ...draft, variantsText: event.target.value })} placeholder="Mix 16&#10;Rocks 12&#10;Shot 10" />
        <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">If variants are set, each variant can carry its own price for staff reference.</span>
      </label>
      <label className="block text-sm font-semibold">
        Add-ons & Modifications
        <textarea className="field mt-2 min-h-20" value={draft.addOnsText} onChange={(event) => setDraft({ ...draft, addOnsText: event.target.value })} placeholder="Less ice 0&#10;Extra shot 5" />
        <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">Set price to 0 for free modifications like less ice or no salt.</span>
      </label>
      <label className="block text-sm font-semibold">
        Internal notes
        <textarea className="field mt-2 min-h-20" value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} placeholder="86 after 10pm, contains nuts, spicy warning, etc." />
      </label>
    </div>
  );
}

function AreasView({ config, tables, setTables }: { config: StoreConfig; tables: TableRoom[]; setTables: (tables: TableRoom[]) => void }) {
  return (
    <Panel title={`Floor layout, ${config.entityPlural.toLowerCase()}, and statuses`}>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tables.map((table) => (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5" key={table.id}>
            <p className="font-semibold">{table.name}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{table.seats || "Window"} seats</p>
            <select
              className="field mt-3"
              value={table.status}
              onChange={(event) =>
                setTables(tables.map((item) => (item.id === table.id ? { ...item, status: event.target.value as TableRoom["status"] } : item)))
              }
            >
              {(["open", "seated", "ordering", "served", "needs-help", "cleaning"] as TableRoom["status"][]).map((status) => (
                <option key={status} value={status}>{config.tableStatusLabels[status]}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function StaffView({ staff, config, setStaff }: { staff: Staff[]; config: StoreConfig; setStaff: (staff: Staff[]) => void }) {
  return (
    <Panel title={`Staff roles & permissions (${config.staffRoles.length} roles)`}>
      <div className="grid gap-3 lg:grid-cols-2">
        {staff.map((person) => (
          <div className="row-card" key={person.id}>
            <div>
              <p className="font-semibold">{person.name}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{person.role} · {person.station}</p>
            </div>
            <select
              className="field max-w-36"
              value={person.status}
              onChange={(event) =>
                setStaff(staff.map((item) => (item.id === person.id ? { ...item, status: event.target.value as Staff["status"] } : item)))
              }
            >
              {(["Clocked in", "Break", "Off"] as Staff["status"][]).map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function HistoryView({ orders, config }: { orders: Order[]; config: StoreConfig }) {
  return (
    <Panel title={`${config.orderName} history`}>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-slate-500">
            <tr>
              <th className="py-3">Order</th>
              <th>Area</th>
              <th>Status</th>
              <th>Items</th>
              <th>Total</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr className="border-t border-slate-200 dark:border-white/10" key={order.id}>
                <td className="py-3 font-semibold">{order.tableName} #{order.number}</td>
                <td>{order.areaName}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>{order.items.length}</td>
                <td>{money(orderTotals(order).total)}</td>
                <td>{shortDate(order.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function ReservationsView({
  config,
  reservations,
  setReservations,
  tables,
}: {
  config: StoreConfig;
  reservations: Reservation[];
  setReservations: (reservations: Reservation[]) => void;
  tables: TableRoom[];
}) {
  function addReservation() {
    setReservations([makeReservation(tables[0]), ...reservations]);
  }

  return (
    <div className="space-y-5">
      <Panel title={config.navigation.reservations}>
        <button className="btn primary mb-4" onClick={addReservation}>Add reservation</button>
        <div className="grid gap-3 lg:grid-cols-2">
          {reservations.map((reservation) => (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10" key={reservation.id}>
              <input className="field" value={reservation.guestName} onChange={(event) => setReservations(reservations.map((item) => item.id === reservation.id ? { ...item, guestName: event.target.value } : item))} />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select className="field" value={reservation.entityId} onChange={(event) => {
                  const table = tables.find((item) => item.id === event.target.value) ?? tables[0];
                  setReservations(reservations.map((item) => item.id === reservation.id ? { ...item, entityId: table.id, entityName: table.name } : item));
                }}>
                  {tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}
                </select>
                <input className="field" type="datetime-local" value={reservation.startsAt} onChange={(event) => setReservations(reservations.map((item) => item.id === reservation.id ? { ...item, startsAt: event.target.value } : item))} />
              </div>
              <div className="mt-3 flex gap-2">
                {(["Booked", "Seated", "Cancelled"] as Reservation["status"][]).map((status) => (
                  <button className={cx("btn compact", reservation.status === status ? "primary" : "secondary")} key={status} onClick={() => setReservations(reservations.map((item) => item.id === reservation.id ? { ...item, status } : item))}>{status}</button>
                ))}
                <button className="btn compact danger ml-auto" onClick={() => setReservations(reservations.filter((item) => item.id !== reservation.id))}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function BillingView({ orders, settings, setSettings }: { orders: Order[]; settings: Settings; setSettings: (settings: Settings) => void }) {
  const openOrders = orders.filter((order) => order.status !== "paid" && order.status !== "cancelled");
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Billing controls">
        <SettingNumber label="Tax rate" value={settings.taxRate} onChange={(taxRate) => setSettings({ ...settings, taxRate })} />
        <SettingNumber label="Service fee" value={settings.serviceChargePercent} onChange={(serviceChargePercent) => setSettings({ ...settings, serviceChargePercent })} />
        <SettingNumber label="Default gratuity" value={settings.defaultTipPercent} onChange={(defaultTipPercent) => setSettings({ ...settings, defaultTipPercent })} />
      </Panel>
      <Panel title="Open bills">
        <div className="space-y-3">
          {openOrders.map((order) => <TotalRow key={order.id} label={`${order.tableName} #${order.number}`} value={money(orderTotals(order).total)} />)}
        </div>
      </Panel>
    </div>
  );
}

function SettingsView({
  applyBusinessType,
  categories,
  config,
  menuItems,
  settings,
  staff,
  tables,
  setCategories,
  setConfig,
  setMenuItems,
  setSettings,
  setStaff,
  setTables,
}: {
  applyBusinessType: (type: BusinessType) => void;
  categories: MenuCategory[];
  config: StoreConfig;
  menuItems: MenuItem[];
  settings: Settings;
  staff: Staff[];
  tables: TableRoom[];
  setCategories: (categories: MenuCategory[]) => void;
  setConfig: (patch: Partial<StoreConfig>) => void;
  setMenuItems: (items: MenuItem[]) => void;
  setSettings: (settings: Settings) => void;
  setStaff: (staff: Staff[]) => void;
  setTables: (tables: TableRoom[]) => void;
}) {
  const navEntries = Object.entries(config.navigation) as Array<[PageKey, string]>;

  function updateNavigation(key: PageKey, value: string) {
    setConfig({ navigation: { ...config.navigation, [key]: value } });
  }

  function addEntity() {
    const nextNumber = tables.length + 1;
    setTables([...tables, { id: makeId("entity"), areaId: seedAreas[0]?.id ?? "area-main", name: `${config.entitySingular} ${nextNumber}`, seats: 2, status: "open" }]);
  }

  function duplicateEntity(table: TableRoom) {
    setTables([...tables, { ...table, id: makeId("entity"), name: `${table.name} Copy` }]);
  }

  function addSpecial() {
    setConfig({ specials: [{ id: makeId("special"), name: "New special", price: 0, description: "", active: true }, ...config.specials] });
  }

  return (
    <div className="space-y-5">
      <Panel title="Business Type setup">
        <div className="grid gap-3 md:grid-cols-3">
          {businessTypes.map((type) => <button className={cx("btn", config.businessType === type ? "primary" : "secondary")} key={type} onClick={() => applyBusinessType(type)}>{type}</button>)}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Store Info & Branding">
          <label className="block text-sm font-semibold">Business name<input className="field mt-2" value={config.businessName} onChange={(event) => setConfig({ businessName: event.target.value, receiptHeader: event.target.value })} /></label>
          <label className="mt-3 block text-sm font-semibold">Logo text<input className="field mt-2" value={config.logoText} onChange={(event) => setConfig({ logoText: event.target.value.slice(0, 3).toUpperCase() })} /></label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Primary color<input className="field mt-2 h-12" type="color" value={config.primaryColor} onChange={(event) => setConfig({ primaryColor: event.target.value })} /></label>
            <label className="text-sm font-semibold">Accent color<input className="field mt-2 h-12" type="color" value={config.accentColor} onChange={(event) => setConfig({ accentColor: event.target.value })} /></label>
          </div>
          <label className="mt-3 block text-sm font-semibold">Theme<input type="checkbox" className="ml-3" checked={settings.darkMode} onChange={(event) => setSettings({ ...settings, darkMode: event.target.checked })} /> Dark mode</label>
        </Panel>

        <Panel title="Labels & Navigation">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Single location label<input className="field mt-2" value={config.entitySingular} onChange={(event) => setConfig({ entitySingular: event.target.value })} /></label>
            <label className="text-sm font-semibold">Plural location label<input className="field mt-2" value={config.entityPlural} onChange={(event) => setConfig({ entityPlural: event.target.value, navigation: { ...config.navigation, areas: event.target.value } })} /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {entityLabelOptions.map((label) => <button className="btn compact secondary" key={label} onClick={() => setConfig({ entitySingular: label.slice(0, -1), entityPlural: label, navigation: { ...config.navigation, areas: label } })}>{label}</button>)}
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {navEntries.map(([key, value]) => <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" key={key}>{key}<input className="field mt-1" value={value} onChange={(event) => updateNavigation(key, event.target.value)} /></label>)}
          </div>
        </Panel>
      </div>

      <Panel title="Floor Layout, Rooms/Tables, Status Labels & Capacity">
        <button className="btn primary mb-4" onClick={addEntity}>Add {config.entitySingular}</button>
        <div className="grid gap-3 lg:grid-cols-2">
          {tables.map((table) => <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10" key={table.id}>
            <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
              <input className="field" value={table.name} onChange={(event) => setTables(tables.map((item) => item.id === table.id ? { ...item, name: event.target.value } : item))} />
              <input className="field" type="number" value={table.seats} onChange={(event) => setTables(tables.map((item) => item.id === table.id ? { ...item, seats: Number(event.target.value) } : item))} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn compact secondary" onClick={() => duplicateEntity(table)}>Duplicate</button>
              <button className="btn compact secondary" onClick={() => setTables(tables.map((item) => item.id === table.id ? { ...item, status: item.status === "open" ? "cleaning" : "open" } : item))}>Lock/Unlock</button>
              <button className="btn compact danger" onClick={() => setTables(tables.filter((item) => item.id !== table.id))}>Delete</button>
            </div>
          </div>)}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Taxes, Fees, Gratuity, Discounts & Receipts">
          <SettingNumber label="Tax" value={settings.taxRate} onChange={(taxRate) => setSettings({ ...settings, taxRate })} />
          <SettingNumber label="Service fee" value={settings.serviceChargePercent} onChange={(serviceChargePercent) => setSettings({ ...settings, serviceChargePercent })} />
          <SettingNumber label="Gratuity" value={settings.defaultTipPercent} onChange={(defaultTipPercent) => setSettings({ ...settings, defaultTipPercent })} />
          <label className="mt-3 block text-sm font-semibold">Receipt footer<textarea className="field mt-2 min-h-20" value={config.receiptFooter} onChange={(event) => setConfig({ receiptFooter: event.target.value })} /></label>
        </Panel>
        <Panel title="Kitchen/Bar Routing, Orders & Tickets">
          {Object.entries(config.stationLabels).map(([key, value]) => <label className="mb-3 block text-sm font-semibold" key={key}>{key}<input className="field mt-1" value={value} onChange={(event) => setConfig({ stationLabels: { ...config.stationLabels, [key]: event.target.value } })} /></label>)}
          <label className="flex items-center gap-3"><input type="checkbox" checked={settings.autoSendBarItems} onChange={(event) => setSettings({ ...settings, autoSendBarItems: event.target.checked })} /> Auto-send bar items</label>
        </Panel>
      </div>

      <Panel title="Specials, Packages, Staff Roles & Permissions">
        <button className="btn primary mb-3" onClick={addSpecial}>Add special/package</button>
        <div className="grid gap-3 lg:grid-cols-2">
          {config.specials.map((special) => <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10" key={special.id}>
            <input className="field" value={special.name} onChange={(event) => setConfig({ specials: config.specials.map((item) => item.id === special.id ? { ...item, name: event.target.value } : item) })} />
            <input className="field mt-2" type="number" value={special.price} onChange={(event) => setConfig({ specials: config.specials.map((item) => item.id === special.id ? { ...item, price: Number(event.target.value) } : item) })} />
            <div className="mt-3 flex gap-2"><button className="btn compact secondary" onClick={() => setConfig({ specials: config.specials.map((item) => item.id === special.id ? { ...item, active: !item.active } : item) })}>{special.active ? "Hide" : "Show"}</button><button className="btn compact danger" onClick={() => setConfig({ specials: config.specials.filter((item) => item.id !== special.id) })}>Delete</button></div>
          </div>)}
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {staff.map((person) => <div className="row-card" key={person.id}><span>{person.name}</span><select className="field max-w-40" value={person.role} onChange={(event) => setStaff(staff.map((item) => item.id === person.id ? { ...item, role: event.target.value as Staff["role"] } : item))}>{config.staffRoles.map((role) => <option key={role}>{role}</option>)}</select></div>)}
        </div>
      </Panel>

      <Panel title="Menu Categories & Items shortcut">
        <div className="grid gap-3 md:grid-cols-2">
          <Metric label="Categories" value={String(categories.length)} helper="Use Menu screen to add/edit/delete" />
          <Metric label="Items" value={String(menuItems.length)} helper="Descriptions, prices, variants, modifiers, add-ons, allergies" />
        </div>
        <button className="btn secondary mt-3" onClick={() => setCategories([...categories, { id: makeId("cat"), name: "New Category", station: "kitchen", color: "slate" }])}>Add category</button>
        <button className="btn secondary mt-3 ml-2" onClick={() => setMenuItems([...menuItems])}>Save menu settings</button>
      </Panel>
    </div>
  );
}

function VoiceModal({
  value,
  result,
  onChange,
  onParse,
  onClose,
  onApply,
}: {
  value: string;
  result: VoiceParseResult | null;
  onChange: (value: string) => void;
  onParse: () => void;
  onClose: () => void;
  onApply: () => void;
}) {
  return (
    <ModalShell title="Voice order confirmation" onClose={onClose}>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        This v1 uses placeholder parsing so it works without API keys. In production, connect speech-to-text and AI item matching here.
      </p>
      <textarea className="field mt-4 min-h-28" value={value} onChange={(event) => onChange(event.target.value)} />
      <div className="mt-3 flex gap-2">
        <button className="btn secondary" onClick={onParse}>Parse speech</button>
        <button className="btn primary" disabled={!result || result.items.length === 0} onClick={onApply}>Add confirmed items</button>
      </div>
      {result && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
          <p className="font-semibold">Assignment: {result.tableName ?? "Needs review"}</p>
          <div className="mt-3 space-y-2">
            {result.items.map((item) => (
              <div className="flex justify-between" key={`${item.name}-${item.quantity}`}>
                <span>{item.quantity}x {item.name}</span>
                <span className="text-slate-500">{item.notes ?? "No notes"}</span>
              </div>
            ))}
          </div>
          {result.warnings.map((warning) => (
            <p className="mt-2 text-sm text-amber-700 dark:text-amber-300" key={warning}>{warning}</p>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

function ReceiptModal({ config, order, settings, onClose }: { config: StoreConfig; order: Order; settings: Settings; onClose: () => void }) {
  const totals = orderTotals(order);
  return (
    <ModalShell title="Receipt preview" onClose={onClose}>
      <div className="receipt rounded-xl bg-white p-5 font-mono text-sm text-slate-950">
        <h2 className="text-center text-lg font-bold">{config.receiptHeader}</h2>
        <p className="text-center">{order.tableName} · #{order.number}</p>
        <div className="my-4 border-t border-dashed border-slate-400" />
        {order.items.filter((item) => item.status !== "voided").map((item) => (
          <div className="mb-2 flex justify-between" key={item.id}>
            <span>{item.quantity}x {item.name}</span>
            <span>{money(itemTotal(item))}</span>
          </div>
        ))}
        <div className="my-4 border-t border-dashed border-slate-400" />
        <TotalRow label="Tax" value={money(totals.tax)} />
        <TotalRow label="Service" value={money(totals.serviceCharge)} />
        <TotalRow label="Tip" value={money(totals.tip)} />
        <TotalRow label="Total" value={money(totals.total)} strong />
        <p className="mt-5 text-center">{config.receiptFooter || settings.receiptFooter}</p>
      </div>
      <button className="btn primary mt-4 w-full print:hidden" onClick={() => window.print()}>
        <Icon name="print" className="size-4" />
        Print receipt
      </button>
    </ModalShell>
  );
}

function SplitModal({ order, config, onClose }: { order: Order; config: StoreConfig; onClose: () => void }) {
  const totals = orderTotals(order);
  return (
    <ModalShell title={`Split ${config.orderName.toLowerCase()}`} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-3">
        {[2, 3, 4].map((count) => (
          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10" key={count}>
            <p className="text-sm text-slate-500">Split {count} ways</p>
            <p className="mt-2 text-2xl font-semibold">{money(totals.total / count)}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Payment capture is a planned backend integration. This preview calculates split totals only.</p>
    </ModalShell>
  );
}

function ModalShell({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-zinc-900">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button className="icon-btn" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Panel({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-zinc-900 sm:p-5">
      <h2 className="mb-4 text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Metric({ helper, label, value }: { helper: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-zinc-900">
      <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{helper}</p>
    </div>
  );
}

function CategoryButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={cx("category-btn", active && "category-btn-active")} onClick={onClick}>
      {label}
    </button>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cx("status-badge", `status-${status}`)}>{status}</span>;
}

function EmptyState({ body, title }: { body: string; title: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-white/20">
      <Icon name="alert" className="mx-auto size-8 text-slate-400" />
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{body}</p>
    </div>
  );
}

function TotalRow({ label, strong, value }: { label: string; strong?: boolean; value: string }) {
  return (
    <div className={cx("flex items-center justify-between gap-3", strong && "text-lg font-semibold")}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function EditablePercent({ label, onChange, value }: { label: string; onChange: (value: number) => void; value: number }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <input
        className="field max-w-24 py-1 text-right"
        min={0}
        step={0.25}
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function SettingNumber({ label, onChange, value }: { label: string; onChange: (value: number) => void; value: number }) {
  return (
    <label className="mb-3 block">
      <span className="text-sm font-semibold">{label}</span>
      <input className="field mt-2" min={0} step={0.25} type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="fixed right-4 top-4 z-[60] space-y-2">
      {toasts.map((toast) => (
        <div className={cx("rounded-xl px-4 py-3 text-sm font-semibold shadow-xl", toast.tone === "success" && "bg-emerald-500 text-white", toast.tone === "warning" && "bg-amber-400 text-slate-950", toast.tone === "info" && "bg-zinc-950 text-white")} key={toast.id}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}
