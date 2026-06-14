import { ReactNode, useState } from "react";
import LogOut from "lucide-react/dist/esm/icons/log-out.js";
import Menu from "lucide-react/dist/esm/icons/menu.js";
import X from "lucide-react/dist/esm/icons/x.js";
import type { AuthUser, PageId } from "../types";
import Sidebar from "./Sidebar";

interface LayoutProps {
  activePage: PageId;
  user: AuthUser;
  children: ReactNode;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

export default function Layout({
  activePage,
  user,
  children,
  onNavigate,
  onLogout,
}: LayoutProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-transparent text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-slate-200 bg-white/95 lg:block">
        <Sidebar activePage={activePage} onNavigate={onNavigate} />
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setIsMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-80 max-w-[86vw] border-r border-slate-200 bg-white shadow-soft">
            <div className="flex justify-end p-3">
              <button
                type="button"
                title="Đóng menu"
                className="icon-button"
                onClick={() => setIsMobileOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <Sidebar
              activePage={activePage}
              onNavigate={onNavigate}
              onClose={() => setIsMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                title="Mở menu"
                className="icon-button lg:hidden"
                onClick={() => setIsMobileOpen(true)}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-teal-700">
                  Macro Keep Track
                </p>
                <p className="truncate text-xs text-slate-500">
                  Xin chào, {user.account}
                </p>
              </div>
            </div>

            <button
              type="button"
              title="Đăng xuất"
              className="secondary-button px-3"
              onClick={onLogout}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</main>
      </div>
    </div>
  );
}
