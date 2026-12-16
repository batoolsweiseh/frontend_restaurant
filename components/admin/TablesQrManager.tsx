"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ExternalLink, Loader2, Plus, Printer, QrCode, Trash2 } from "lucide-react";
import { addTable, deleteTable } from "@/lib/api";
import { RESTAURANT_FULL_NAME } from "@/lib/constants";
import { TableInfo } from "@/lib/types";
import { BaronEmblem } from "@/components/ui/BrandTitle";
import { EmptyState } from "@/components/ui/StateViews";

interface TablesQrManagerProps {
  tables: TableInfo[];
  onRefresh: () => Promise<void>;
}

export function TablesQrManager({ tables, onRefresh }: TablesQrManagerProps) {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [newCode, setNewCode] = useState("");
  const [newSeats, setNewSeats] = useState(4);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [printSingleCode, setPrintSingleCode] = useState<string | null>(null);

  useEffect(() => {
    if (tables.length === 0) return;
    let cancelled = false;
    const baseOrigin = window.location.origin;

    async function generateAll() {
      const entries = await Promise.all(
        tables.map(async (table) => {
          const url = `${baseOrigin}/t/${encodeURIComponent(table.code)}`;
          const dataUrl = await QRCode.toDataURL(url, {
            width: 240,
            margin: 2,
            color: {
              dark: "#141414",
              light: "#faf7f0",
            },
          });
          return [table.code, dataUrl] as const;
        })
      );
      if (!cancelled) {
        setQrMap(Object.fromEntries(entries));
      }
    }

    void generateAll();
    return () => {
      cancelled = true;
    };
  }, [tables]);

  async function handleAddTable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await addTable(newCode, newSeats);
      setNewCode("");
      setNewSeats(4);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إضافة الطاولة");
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(code: string) {
    await deleteTable(code);
    await onRefresh();
  }

  function handlePrint(singleCode: string | null) {
    setPrintSingleCode(singleCode);
    window.setTimeout(() => {
      window.print();
      setPrintSingleCode(null);
    }, 80);
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-dark">
            الطاولات ورموز QR
          </h2>
          <p className="text-xs text-brand-sage">
            كل رمز QR يفتح المنيو وخدمة أبو سليم الخاصة بالطاولة مباشرة.
          </p>
        </div>

        <button
          type="button"
          disabled={tables.length === 0}
          onClick={() => handlePrint(null)}
          className="btn-luxury inline-flex min-h-[44px] items-center gap-2 rounded-box px-4 py-2.5 text-sm font-bold disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          طباعة جميع رموز QR
        </button>
      </div>

      {/* Add Table Form */}
      <form
        onSubmit={handleAddTable}
        className="no-print flex flex-wrap items-end gap-3 rounded-card border border-brand-border bg-brand-surface p-4 shadow-card"
      >
        <div className="min-w-[160px] flex-1">
          <label
            htmlFor="table-code-input"
            className="block text-xs font-bold text-brand-dark"
          >
            رقم أو رمز الطاولة
          </label>
          <input
            id="table-code-input"
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="مثلاً: 15 أو VIP1"
            className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
          />
        </div>

        <div className="w-32">
          <label
            htmlFor="table-seats-input"
            className="block text-xs font-bold text-brand-dark"
          >
            عدد المقاعد
          </label>
          <input
            id="table-seats-input"
            type="number"
            min={1}
            max={20}
            value={newSeats}
            onChange={(e) => setNewSeats(Number(e.target.value))}
            className="mt-1.5 min-h-[44px] w-full rounded-box border border-brand-border bg-brand-cream/70 px-3 text-sm text-brand-dark focus:border-brand-dark focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={adding}
          className="btn-luxury inline-flex min-h-[44px] items-center gap-2 rounded-box px-5 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          {adding ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          إضافة طاولة
        </button>

        {error ? (
          <p role="alert" className="w-full text-xs font-bold text-red-700">
            {error}
          </p>
        ) : null}
      </form>

      {/* Tables Grid */}
      {tables.length === 0 ? (
        <EmptyState
          title="لا توجد طاولات مسجلة"
          description="أضف طاولة جديدة لتوليد رمز QR خاص بها."
          icon={<QrCode className="h-6 w-6" aria-hidden="true" />}
        />
      ) : (
        <div className="print-only-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => {
            const qrSrc = qrMap[table.code];
            const tableUrl = `/t/${encodeURIComponent(table.code)}`;
            const hiddenInPrint =
              printSingleCode !== null && printSingleCode !== table.code;

            return (
              <article
                key={table.code}
                className={`${
                  hiddenInPrint ? "hidden print:hidden" : ""
                } flex flex-col items-center rounded-card border border-[#b9934c]/40 bg-brand-surface p-5 text-center shadow-card`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="rounded-pill bg-brand-gold-soft px-3 py-1 text-xs font-bold text-brand-dark">
                    {table.seats} مقاعد
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BaronEmblem className="h-6 w-6 shrink-0" />
                    <span className="luxury-italic text-xs font-bold text-brand-dark">
                      {RESTAURANT_FULL_NAME}
                    </span>
                  </span>
                </div>

                <h3 className="mt-3 text-xl font-bold text-brand-dark">
                  {table.label}
                </h3>

                <div className="mt-3 flex h-48 w-48 items-center justify-center rounded-card border border-brand-border bg-brand-surface p-2">
                  {qrSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrSrc}
                      alt={`رمز QR لطاولة ${table.code}`}
                      className="h-44 w-44 object-contain"
                    />
                  ) : (
                    <Loader2
                      className="h-6 w-6 animate-spin text-brand-sage"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className="mt-2 text-xs text-brand-sage">
                  امسح الرمز لتصفح المنيو والطلب من طاولتك
                </p>

                <div className="no-print mt-4 flex w-full flex-wrap items-center justify-center gap-2 border-t border-brand-border/70 pt-3">
                  <button
                    type="button"
                    onClick={() => handlePrint(table.code)}
                    className="btn-luxury inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-box px-3 py-2 text-xs font-bold"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    طباعة
                  </button>

                  <Link
                    href={tableUrl}
                    className="btn-luxury inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-box px-3 py-2 text-xs font-bold"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    فتح
                  </Link>

                  <button
                    type="button"
                    onClick={() => void handleDelete(table.code)}
                    aria-label={`حذف ${table.label}`}
                    className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
