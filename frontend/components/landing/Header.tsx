"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, Search, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { AuthModal } from "@/components/auth/AuthModal";

const navItems = [
  { label: "Features", href: "#features" },
  { label: "How it Works", href: "#how-it-works" },
  { label: "Destinations", href: "#destinations" },
  { label: "Pricing", href: "#pricing" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLoginMode, setIsLoginMode] = useState(true);

  const openAuthModal = (mode: "login" | "signup") => {
    setIsLoginMode(mode === "login");
    setIsAuthModalOpen(true);
    setMenuOpen(false);
  };

  return (
    <>
      <nav aria-label="Main navigation" className="absolute inset-x-0 top-0 z-30 text-white">
        <div className="mx-auto flex h-20 max-w-[1500px] items-center justify-between px-6 sm:h-24 sm:px-10 lg:px-16">
          <Link href="/" className="flex items-center gap-2.5" aria-label="EscapeRoute home">
            <Image
              src="/images/logo-removebg-preview.png"
              alt=""
              width={38}
              height={38}
              className="h-[38px] w-auto object-contain"
              priority
            />
            <span className="text-lg font-bold tracking-tight text-white sm:text-xl">EscapeRoute</span>
          </Link>

          <div className="hidden items-center gap-7 lg:flex">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-white/75 transition-colors hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-4 md:flex">
            <a
              href="#destinations"
              aria-label="Browse destinations"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <Search className="h-4 w-4" />
            </a>
            <button
              onClick={() => openAuthModal("login")}
              className="cursor-pointer text-sm font-semibold text-white/85 transition-colors hover:text-white"
            >
              Sign In
            </button>
            <button
              onClick={() => openAuthModal("signup")}
              className="cursor-pointer rounded-lg bg-[#327db5] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#286b9d]"
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/10 md:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="absolute inset-x-4 top-full flex flex-col gap-1 rounded-xl border border-white/15 bg-slate-950/95 p-4 shadow-xl backdrop-blur-md md:hidden">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white"
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex gap-3 border-t border-white/15 pt-3">
              <button
                onClick={() => openAuthModal("login")}
                className="flex-1 cursor-pointer rounded-lg border border-white/25 px-3 py-2.5 text-sm font-semibold"
              >
                Sign In
              </button>
              <button
                onClick={() => openAuthModal("signup")}
                className="flex-1 cursor-pointer rounded-lg bg-[#327db5] px-3 py-2.5 text-sm font-semibold"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </nav>

      <Modal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)}>
        <AuthModal
          isLogin={isLoginMode}
          onClose={() => setIsAuthModalOpen(false)}
          onToggleMode={() => setIsLoginMode(!isLoginMode)}
        />
      </Modal>
    </>
  );
}
