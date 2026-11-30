import React from "react";
import {
  Bell,
  Brain,
  Cpu,
  Grid,
  MessageSquare,
  Moon,
  Settings,
  UserCircle2,
  X,
} from "lucide-react";
import { AppView } from "../types/ira";

interface SidebarProps {
  open: boolean;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onClose: () => void;
}

const MENU_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "jarvis", label: "JARVIS Manager", icon: Cpu },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "dreams", label: "Dreams", icon: Moon },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "avatar", label: "Avatar Studio", icon: UserCircle2 },
  { id: "features", label: "Feature Center", icon: Grid },
  { id: "settings", label: "Settings", icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  activeView,
  onSelectView,
  onClose,
}) => {
  return (
    <>
      {/* Backdrop on mobile / overlay drawer */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-50 flex h-full w-64 flex-col border-r border-slate-200/80 bg-white/95 p-4 backdrop-blur-xl transition-transform duration-200 dark:border-white/10 dark:bg-[#0B0F19]/95 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between px-2 py-2">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Ira AI
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  if (window.innerWidth < 1024) {
                    onClose();
                  }
                }}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/70 pt-3 px-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
          Friendly AI Companion · Local + Cloud Ready
        </div>
      </aside>
    </>
  );
};
