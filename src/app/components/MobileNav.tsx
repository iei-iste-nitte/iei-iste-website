"use client";

import { useEffect, useId, useState } from "react";
import { Menu, X } from "lucide-react";
import AuthLink from "./AuthLink";

const links = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About" },
  { href: "#events", label: "Events" },
  { href: "#team", label: "Our Team" },
  { href: "#contact", label: "Contact" },
];

/**
 * Touch-friendly menu for narrow screens. The desktop `.nav-links` row is
 * untouched; this button/panel is only displayed at <= 600px (see globals.css).
 */
export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 600) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <div className="mobile-nav">
      <button
        type="button"
        className="mobile-nav-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      <nav
        id={panelId}
        className={`mobile-nav-panel${open ? " is-open" : ""}`}
        aria-label="Primary"
        hidden={!open}
      >
        {links.map((link) => (
          <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
            {link.label}
          </a>
        ))}
        <AuthLink onClick={() => setOpen(false)} />
      </nav>
    </div>
  );
}
