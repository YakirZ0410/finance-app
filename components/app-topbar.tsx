"use client";

import LogoutButton from "@/components/logout-button";

const pageTitles: Record<string, string> = {
  "/dashboard": "דשבורד",
  "/transactions": "תנועות",
  "/recurring-transactions": "קבועות",
  "/budgets": "קביעת תקציב",
  "/categories": "קטגוריות",
  "/reports": "ניתוח מצב",
  "/saving-opportunities": "הזדמנויות לחיסכון",
  "/investment-simulator": "סימולטור השקעה",
  "/credit-data": "נתונים מאשראי",
};

type AppTopbarProps = {
  pathname?: string;
  displayName: string;
  isSidebarOpen: boolean;
  onMenuToggle: () => void;
};

function HamburgerIcon() {
  return (
    <span className="flex h-5 w-5 flex-col justify-between" aria-hidden="true">
      <span className="block h-0.5 rounded-full bg-current" />
      <span className="block h-0.5 rounded-full bg-current" />
      <span className="block h-0.5 rounded-full bg-current" />
    </span>
  );
}

export default function AppTopbar({
  pathname = "",
  displayName,
  isSidebarOpen,
  onMenuToggle,
}: AppTopbarProps) {
  const safePathname = typeof pathname === "string" ? pathname : "";

  const matchedTitle =
    Object.entries(pageTitles).find(([key]) => {
      return safePathname === key || safePathname.startsWith(`${key}/`);
    })?.[1] ?? "ניהול כלכלי";

  return (
    <header className="border-b border-slate-200 bg-white px-4 py-4 md:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onMenuToggle}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-300 text-slate-900 transition hover:bg-slate-100"
            aria-expanded={isSidebarOpen}
            aria-controls="app-sidebar"
            aria-label={isSidebarOpen ? "סגור תפריט" : "פתח תפריט"}
          >
            <HamburgerIcon />
          </button>

          <div>
            <p className="text-sm text-slate-500">אזור אישי</p>
            <h1 className="text-2xl font-bold text-slate-900">{matchedTitle}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm text-slate-500">מחובר כעת</p>
            <p className="font-medium text-slate-900">{displayName}</p>
          </div>

          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
