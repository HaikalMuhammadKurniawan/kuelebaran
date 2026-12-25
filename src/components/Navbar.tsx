import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Cookie, Search } from "lucide-react";
import { CFG } from "../config";

const NAV_ITEMS = [
  { to: "/", label: "Order", icon: Cookie, match: (p: string) => p === "/" || p === "/index.html" },
  { to: "/lacak", label: "Lacak", icon: Search, match: (p: string) => p.startsWith("/lacak") }
];

export function Navbar() {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-nastar/30 bg-pandan/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-white no-underline">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-nastar text-pandan shadow-sm">
            <Cookie className="h-5 w-5" />
          </span>
          <div>
            <span className="block font-serif text-lg font-bold leading-tight tracking-tight">
              {CFG.toko}
            </span>
            <span className="block text-[11px] font-medium text-nastar-soft/80">
              1 Dus Isi 6 Toples
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-full bg-pandan-dark/70 p-1" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active ? "text-pandan" : "text-white/85 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-nastar shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
