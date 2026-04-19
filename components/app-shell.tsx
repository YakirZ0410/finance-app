"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import AppSidebar from "@/components/app-sidebar";
import AppTopbar from "@/components/app-topbar";

type AppShellProps = {
  children: React.ReactNode;
  displayName: string;
};

export default function AppShell({ children, displayName }: AppShellProps) {
  const pathname = usePathname() || "";
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <div className="mx-auto min-h-screen max-w-[1600px]">
        <AppSidebar
          pathname={pathname}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />
        <div className="min-w-0 flex-1">
          <AppTopbar
            pathname={pathname}
            displayName={displayName}
            isSidebarOpen={isSidebarOpen}
            onMenuToggle={() => setIsSidebarOpen((current) => !current)}
          />
          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
