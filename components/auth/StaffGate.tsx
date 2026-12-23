"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { parseApiJson } from "@/lib/api/http";
import type { StaffRole } from "@/lib/types";

interface StaffSession {
  id: string;
  role: StaffRole;
}

interface StaffGateProps {
  allowedRoles: StaffRole[];
  children: ReactNode;
}

const roleLabels: Record<StaffRole, string> = {
  admin: "الإدارة",
  captain: "الكابتن",
  kitchen: "المطبخ",
  bar: "البار",
  shisha: "الأراجيل والفحم",
};

export function StaffGate({ allowedRoles, children }: StaffGateProps) {
  const [session, setSession] = useState<StaffSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) return null;
        const result = await parseApiJson<{ data: { staff: StaffSession } }>(
          response,
          "تعذر التحقق من جلسة الموظف"
        );
        return result.data.staff;
      })
      .then((staff) => {
        if (!active) return;
        setSession(staff);
        setError(null);
      })
      .catch((sessionError: unknown) => {
        if (!active) return;
        setError(sessionError instanceof Error ? sessionError.message : "تعذر التحقق من الجلسة");
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await parseApiJson<{ data: { staff: StaffSession } }>(
        response,
        "تعذر تسجيل الدخول"
      );
      setSession(result.data.staff);
      setPassword("");
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "تعذر تسجيل الدخول");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setError("تعذر تسجيل الخروج، حاول مرة أخرى");
        return;
      }
      setSession(null);
    } catch {
      setError("تعذر الاتصال لتسجيل الخروج، حاول مرة أخرى");
    }
  }

  async function handleSwitchAccount() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setError("تعذر تبديل الحساب، حاول مرة أخرى");
        return;
      }
      setSession(null);
      setEmail("");
      setPassword("");
    } catch {
      setError("تعذر الاتصال لتبديل الحساب، حاول مرة أخرى");
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return <main className="grid min-h-screen place-items-center bg-brand-cream text-brand-dark">جاري التحقق من الدخول...</main>;
  }

  if (session && (session.role === "admin" || allowedRoles.includes(session.role))) {
    return (
      <>
        {children}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="fixed bottom-3 left-3 z-50 min-h-[44px] rounded-lg border border-brand-gold bg-brand-surface px-3 py-2 text-sm font-bold text-brand-dark shadow-card"
        >
          تسجيل خروج ({roleLabels[session.role]})
        </button>
      </>
    );
  }

  if (session) {
    return (
      <main className="grid min-h-screen place-items-center bg-brand-cream p-4 text-brand-dark">
        <section className="w-full max-w-md rounded-2xl bg-brand-surface p-6 text-center shadow-card">
          <h1 className="text-xl font-bold">ليس لديك صلاحية لهذه الشاشة</h1>
          <p className="mt-2 text-sm">حسابك مسجل بدور {roleLabels[session.role]}.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              disabled={submitting}
              className="rounded-lg bg-brand-dark px-5 py-3 font-bold text-white disabled:opacity-60"
            >
              {submitting ? "جاري تبديل الحساب..." : "تبديل الحساب والدخول"}
            </button>
            {error ? <p role="alert" className="text-sm font-semibold text-red-700">{error}</p> : null}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center bg-brand-cream p-4 text-brand-dark" dir="rtl">
      <form onSubmit={handleLogin} className="w-full max-w-md rounded-2xl bg-brand-surface p-6 shadow-card">
        <h1 className="text-2xl font-bold">دخول الموظفين</h1>
        <p className="mt-2 text-sm text-brand-sage">سجّل الدخول بحساب المطعم للوصول إلى لوحة العمل.</p>
        <label className="mt-6 block text-sm font-semibold" htmlFor="staff-email">البريد الإلكتروني</label>
        <input
          id="staff-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 min-h-12 w-full rounded-lg border border-brand-gold/50 bg-white px-3"
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="staff-password">كلمة المرور</label>
        <input
          id="staff-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 min-h-12 w-full rounded-lg border border-brand-gold/50 bg-white px-3"
        />
        {error ? <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={submitting}
          className="mt-5 min-h-12 w-full rounded-lg bg-brand-dark px-4 font-bold text-white disabled:opacity-60"
        >
          {submitting ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
        </button>
      </form>
    </main>
  );
}
