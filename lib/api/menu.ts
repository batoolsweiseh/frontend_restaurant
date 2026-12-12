import { ItemType, MenuItem, MenuItemInput, Station } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
} from "./storage";

function resolveItemType(station: Station, category: string, explicit?: ItemType): ItemType {
  if (explicit) return explicit;
  if (station === "bar") return "مشروبات";
  if (station === "shisha") return "أراجيل";
  if (category.includes("حلوي")) return "حلويات";
  return "أكل";
}

export async function getMenu(): Promise<MenuItem[]> {
  const snapshot = await fetchSharedSnapshot();
  return snapshot.menu;
}

export async function createMenuItem(input: MenuItemInput): Promise<MenuItem> {
  const snapshot = await fetchSharedSnapshot();
  const newItem: MenuItem = {
    ...input,
    itemType: resolveItemType(input.station, input.category, input.itemType),
    needsPriceCheck: input.price <= 0,
    id: `item-${Date.now()}`,
  };
  const next = [newItem, ...snapshot.menu];
  await postSharedSync({ action: "setMenu", menu: next });
  return newItem;
}

export async function updateMenuItem(
  id: string,
  patch: Partial<MenuItemInput>
): Promise<MenuItem> {
  const snapshot = await fetchSharedSnapshot();
  let updatedItem: MenuItem | null = null;
  const next = snapshot.menu.map((item) => {
    if (item.id !== id) return item;
    const nextStation = patch.station ?? item.station;
    const nextCategory = patch.category ?? item.category;
    const nextPrice = patch.price ?? item.price;
    updatedItem = {
      ...item,
      ...patch,
      itemType: resolveItemType(nextStation, nextCategory, patch.itemType ?? item.itemType),
      needsPriceCheck:
        patch.needsPriceCheck ?? (nextPrice > 0 ? false : item.needsPriceCheck),
    };
    return updatedItem;
  });
  if (!updatedItem) {
    throw new Error("الصنف المطلوب غير موجود");
  }
  await postSharedSync({ action: "setMenu", menu: next });
  return updatedItem;
}

export async function toggleMenuItemAvailability(id: string): Promise<MenuItem> {
  const target = (await fetchSharedSnapshot()).menu.find((item) => item.id === id);
  if (!target) {
    throw new Error("الصنف المطلوب غير موجود");
  }
  return updateMenuItem(id, { available: !target.available });
}

export async function deleteMenuItem(id: string): Promise<void> {
  const snapshot = await fetchSharedSnapshot();
  const next = snapshot.menu.filter((item) => item.id !== id);
  await postSharedSync({ action: "setMenu", menu: next });
}
