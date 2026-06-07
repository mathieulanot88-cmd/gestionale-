import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Map as MapIcon, CalendarDays, Plus, ChefHat, BookOpen, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/mappa", label: "Mappa", icon: MapIcon },
  { href: "/prenotazioni", label: "Prenotazioni", icon: CalendarDays },
  { href: "/cucina", label: "Cucina", icon: ChefHat },
  { href: "/listino", label: "Listino", icon: BookOpen },
  { href: "/statistiche", label: "Statistiche", icon: BarChart3 },
];

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  return (
    <div className="h-screen bg-background flex flex-col md:flex-row overflow-hidden">

      {/* ── Mobile top bar (logo only) ── */}
      <header className="md:hidden flex items-center justify-between px-4 h-14 border-b bg-sidebar shrink-0">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-primary rounded flex items-center justify-center text-primary-foreground font-serif font-bold text-lg">
            T
          </div>
          <span className="font-serif text-lg font-bold tracking-tight text-sidebar-foreground">Tavola</span>
        </Link>
        <Link href="/prenotazioni/nuova">
          <Button size="sm" className="h-9 px-3 gap-1.5" data-testid="btn-new-reservation-sidebar">
            <Plus className="w-4 h-4" />
            <span className="text-xs">Nuova</span>
          </Button>
        </Link>
      </header>

      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex w-64 border-r bg-sidebar flex-col shrink-0">
        <div className="p-6 border-b border-sidebar-border">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded flex items-center justify-center text-primary-foreground font-serif font-bold text-xl">
              T
            </div>
            <span className="font-serif text-xl font-bold tracking-tight text-sidebar-foreground">Tavola</span>
          </Link>
        </div>

        <nav className="p-4 space-y-1 flex-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <Link href="/prenotazioni/nuova">
            <Button className="w-full justify-start gap-2" variant="default" data-testid="btn-new-reservation-sidebar">
              <Plus className="w-4 h-4" />
              Nuova Prenotazione
            </Button>
          </Link>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 overflow-auto">
        {/* Bottom nav padding spacer on mobile */}
        <div className="p-4 pb-24 md:p-8 md:pb-8 min-h-full">
          {children}
        </div>
      </main>

      {/* ── Mobile bottom navigation bar ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-sidebar border-t border-border flex items-stretch h-16 safe-area-pb">
        {navItems.map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center h-full gap-0.5 transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-sidebar-foreground/60 hover:text-sidebar-foreground"
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon className={cn("w-5 h-5", isActive && "stroke-[2.5]")} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
