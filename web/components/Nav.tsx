"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/insights", label: "Analysis" },
  { href: "/graph", label: "Graph" },
  { href: "/ask", label: "Ask the graph" },
  { href: "/report", label: "Graph report" },
];

export default function Nav() {
  const path = usePathname().replace(/(.)\/$/, "$1"); // "/insights/" -> "/insights"
  return (
    <nav className="nav">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
