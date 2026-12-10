import { TableInfo } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
  STORAGE_KEYS,
  writeStore,
} from "./storage";

export async function getTables(): Promise<TableInfo[]> {
  const snapshot = await fetchSharedSnapshot();
  return snapshot.tables;
}

export async function getTableByCode(code: string): Promise<TableInfo | null> {
  const tables = await getTables();
  return tables.find((t) => t.code === code) ?? null;
}

export async function addTable(code: string, seats = 4): Promise<TableInfo> {
  const cleanCode = code.trim();
  if (!cleanCode) {
    throw new Error("الرجاء إدخال رقم أو رمز الطاولة");
  }
  const snapshot = await fetchSharedSnapshot();
  if (snapshot.tables.some((t) => t.code === cleanCode)) {
    throw new Error("هذه الطاولة موجودة مسبقاً");
  }
  const newTable: TableInfo = {
    code: cleanCode,
    label: `طاولة ${cleanCode}`,
    seats: Math.max(1, seats),
    active: true,
  };
  const next = [...snapshot.tables, newTable];
  writeStore(STORAGE_KEYS.TABLES, next);
  await postSharedSync({ action: "setTables", tables: next });
  return newTable;
}

export async function deleteTable(code: string): Promise<void> {
  const snapshot = await fetchSharedSnapshot();
  const next = snapshot.tables.filter((t) => t.code !== code);
  writeStore(STORAGE_KEYS.TABLES, next);
  await postSharedSync({ action: "setTables", tables: next });
}
