"use client";

import { useEffect } from "react";
import Link from "next/link";

const navItems = [
  { href: "/dashboard", label: "דשבורד" },
  { href: "/transactions", label: "תנועות" },
  { href: "/recurring-transactions", label: "קבועות" },
  { href: "/budgets", label: "קביעת תקציב" },
  { href: "/reports", label: "ניתוח מצב" },
  { href: "/saving-opportunities", label: "הזדמנויות לחיסכון" },
  { href: "/investment-simulator", label: "סימולטור השקעה" },
];

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-slate-200 px-6 py-5">
        <h2 className="text-xl font-bold text-slate-900">ניהול כלכלי</h2>
        <p className="mt-1 text-sm text-slate-500">תפריט ראשי</p>
      </div>

      <nav className="flex-1 space-y-2 p-4">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`block rounded-xl px-4 py-3 text-sm font-medium transition ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

type AppSidebarProps = {
  pathname: string;
  isOpen: boolean;
  onClose: () => void;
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

export default function AppSidebar({
  pathname,
  isOpen,
  onClose,
}: AppSidebarProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 transition ${
        isOpen ? "pointer-events-auto" : "pointer-events-none"
      }`}
      aria-hidden={!isOpen}
    >
      <div
        className={`absolute inset-0 bg-slate-950/35 transition-opacity duration-200 ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
      />

      <aside
        id="app-sidebar"
        className={`absolute right-0 top-0 h-full w-72 max-w-[85vw] border-l border-slate-200 bg-white shadow-2xl transition-transform duration-200 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="תפריט ראשי"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-900 transition hover:bg-slate-100"
            aria-label="סגור תפריט"
          >
            <HamburgerIcon />
          </button>

          <h2 className="text-lg font-bold text-slate-900">תפריט</h2>
        </div>

        <SidebarContent pathname={pathname} onNavigate={onClose} />
      </aside>
    </div>
  );
}
