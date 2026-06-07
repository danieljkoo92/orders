import type { Order, OrderItem } from "@/types/order-flow";

export function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export function itemTotal(item: OrderItem) {
  const modifierTotal = item.modifiers.reduce((sum, modifier) => sum + modifier.price, 0);
  return (item.price + modifierTotal) * item.quantity;
}

export function orderSubtotal(order: Pick<Order, "items">) {
  return order.items
    .filter((item) => item.status !== "voided")
    .reduce((sum, item) => sum + itemTotal(item), 0);
}

export function orderTotals(
  order: Pick<Order, "items" | "discountPercent" | "taxRate" | "serviceChargePercent" | "tipPercent">,
) {
  const subtotal = orderSubtotal(order);
  const discount = subtotal * (order.discountPercent / 100);
  const discountedSubtotal = Math.max(subtotal - discount, 0);
  const serviceCharge = discountedSubtotal * (order.serviceChargePercent / 100);
  const taxableAmount = discountedSubtotal + serviceCharge;
  const tax = taxableAmount * (order.taxRate / 100);
  const tip = discountedSubtotal * (order.tipPercent / 100);
  const total = discountedSubtotal + serviceCharge + tax + tip;

  return {
    subtotal,
    discount,
    discountedSubtotal,
    serviceCharge,
    tax,
    tip,
    total,
  };
}

export function compactTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
