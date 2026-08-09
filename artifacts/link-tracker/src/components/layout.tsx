import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Activity, Link as LinkIcon, Map } from "lucide-react";

export function Sidebar() {
  const [location] = useLocation();

  const links = [
    { href: "/", label: "Overview", icon: Activity },
    { href: "/links", label: "Tracker Links", icon: LinkIcon },
  ];

  return (
    <div className="w-64 flex flex-col bg-sidebar border-r border-sidebar-border min-h-screen">
      <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
        <div className="flex items-center gap-2 text-sidebar-primary">
          <Map className="w-5 h-5" />
          <span className="font-mono font-bold tracking-wider uppercase text-sm">SURVEILLANCE</span>
        </div>
      </div>
      <div className="flex-1 py-6 px-4 flex flex-col gap-2">
        {links.map((link) => {
          const isActive = location === link.href || (link.href !== "/" && location.startsWith(link.href));
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive 
                  ? "bg-sidebar-accent text-sidebar-primary" 
                  : "text-sidebar-foreground hover:bg-sidebar-accent/50"
              )}
            >
              <Icon className="w-4 h-4" />
              {link.label}
            </Link>
          );
        })}
      </div>
      <div className="p-4 border-t border-sidebar-border">
        <div className="text-xs font-mono text-muted-foreground uppercase text-center opacity-50">
          SYS.SECURE.LINK
        </div>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background text-foreground selection:bg-primary/20">
      <Sidebar />
      <main className="flex-1 overflow-auto h-screen">
        {children}
      </main>
    </div>
  );
}
