import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { CFG } from "../config";

const NAV = [
  { to: "/", label: "Pesan", match: (p: string) => p === "/" || p === "/index.html" },
  { to: "/lacak", label: "Lacak", match: (p: string) => p.startsWith("/lacak") }
];

export function Navbar() {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-pandan text-bone shadow-[0_1px_0_rgb(242_238_228/0.1)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="font-serif text-xl font-semibold tracking-tight text-bone no-underline">
          {CFG.toko}
        </Link>

        <nav className="flex items-center gap-6" aria-label="Navigasi utama">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`relative py-2 text-sm font-semibold no-underline transition-colors duration-150 ${
                  active ? "text-bone" : "text-bone/65 hover:text-bone"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-nastar"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
