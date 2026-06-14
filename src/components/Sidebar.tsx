import type { LucideIcon } from "lucide-react";
import LayoutDashboard from "lucide-react/dist/esm/icons/layout-dashboard.js";
import ListPlus from "lucide-react/dist/esm/icons/list-plus.js";
import NotebookPen from "lucide-react/dist/esm/icons/notebook-pen.js";
import Target from "lucide-react/dist/esm/icons/target.js";
import type { PageId } from "../types";

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onClose?: () => void;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "goals", label: "Mục tiêu tập luyện", icon: Target },
  { id: "tracker", label: "Macro keep track", icon: NotebookPen },
  { id: "foods", label: "Thêm món ăn", icon: ListPlus },
];

export default function Sidebar({
  activePage,
  onNavigate,
  onClose,
}: SidebarProps) {
  return (
    <nav className="flex h-full flex-col gap-2 p-3">
      <div className="px-3 py-4">
        <p className="text-xs font-bold uppercase text-teal-700">Macro</p>
        <h1 className="mt-1 text-xl font-bold text-slate-950">Keep Track</h1>
      </div>

      <div className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;

          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => {
                onNavigate(item.id);
                onClose?.();
              }}
              className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
                isActive
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
