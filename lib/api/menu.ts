import { INITIAL_MENU_ITEMS } from "@/lib/mock/menu";
import { MenuItem, MenuItemInput } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
  readStore,
  STORAGE_KEYS,
  writeStore,
} from "./storage";

export async function getMenu(): Promise<MenuItem[]> {
  const snapshot = await fetchSharedSnapshot();
  return snapshot.menu;
}

export async function createMenuItem(input: MenuItemInput): Promise<MenuItem> {
  const snapshot = await fetchSharedSnapshot();
  const newItem: MenuItem = {
    ...input,
    id: `item-${Date.now()}`,
  };
  const next = [newItem, ...snapshot.menu];
  writeStore(STORAGE_KEYS.MENU, next);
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
    updatedItem = { ...item, ...patch };
    return updatedItem;
  });
  if (!updatedItem) {
    throw new Error("الصنف المطلوب غير موجود");
  }
  writeStore(STORAGE_KEYS.MENU, next);
  await postSharedSync({ action: "setMenu", menu: next });
  return updatedItem;
}

export async function toggleMenuItemAvailability(id: string): Promise<MenuItem> {
  const current = (await fetchSharedSnapshot()).menu;
  const target =
    current.find((item) => item.id === id) ??
    readStore<MenuItem[]>(STORAGE_KEYS.MENU, INITIAL_MENU_ITEMS).find(
      (item) => item.id === id
    );
  if (!target) {
    throw new Error("الصنف المطلوب غير موجود");
  }
  return updateMenuItem(id, { available: !target.available });
}

export async function deleteMenuItem(id: string): Promise<void> {
  const snapshot = await fetchSharedSnapshot();
  const next = snapshot.menu.filter((item) => item.id !== id);
  writeStore(STORAGE_KEYS.MENU, next);
  await postSharedSync({ action: "setMenu", menu: next });
}
