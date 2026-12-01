"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard, Map, Bookmark, Settings, Plus,
  Search, Bell, ChevronDown, LogOut, User, Menu, X, Compass,
  ArrowRight
} from "lucide-react";

const notificationReadKey = "escaperoute-trip-notification-read";
const notificationReadEvent = "escaperoute-notification-read";

function subscribeToNotificationRead(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(notificationReadEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(notificationReadEvent, onChange);
  };
}

function getNotificationReadSnapshot() {
  return window.localStorage.getItem(notificationReadKey) === "true";
}

function getServerNotificationReadSnapshot() {
  return false;
}

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: Plus, label: "New Trip", path: "/create-trip" },
  { icon: Bookmark, label: "Saved Trips", path: "/saved-trips" },
  { icon: Map, label: "Explore Map", path: "/explore" },
  { icon: Compass, label: "Discover", path: "/discover" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationRead = useSyncExternalStore(
    subscribeToNotificationRead,
    getNotificationReadSnapshot,
    getServerNotificationReadSnapshot
  );
  const [searchQuery, setSearchQuery] = useState("");
  const { data: session, status } = useSession();

  const isCollapsed = !sidebarOpen;

  const username = status === "loading"
    ? "Loading profile..."
    : session?.user?.username || "Traveler";
  const userEmail = session?.user?.email || "";

  const initialsSource = session?.user?.username;
  const userInitials = initialsSource
    ? initialsSource
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : status === "loading" ? "…" : "TR";

  // Close sidebar on route change (mobile)
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSidebarOpen(window.innerWidth >= 1024);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (profileOpen && !target.closest(".profile-dropdown")) {
        setProfileOpen(false);
      }
      if (notificationsOpen && !target.closest(".notification-popover")) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [profileOpen, notificationsOpen]);

  const markNotificationRead = () => {
    window.localStorage.setItem(notificationReadKey, "true");
    window.dispatchEvent(new Event(notificationReadEvent));
  };

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.body.style.overflow = sidebarOpen ? 'hidden' : 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [sidebarOpen]);

  const isActive = (path: string) => pathname === path || pathname?.startsWith(path + "/");

  const handleNavClick = (path: string) => {
    router.push(path);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="h-screen flex bg-slate-50 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity duration-300"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-100
          flex flex-col transition-all duration-300 ease-in-out overflow-hidden
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          ${sidebarOpen ? 'w-72' : 'w-0 lg:w-20'}
        `}
      >
        {/* Logo */}
        <div className={`flex items-center gap-2.5 h-16 border-b border-slate-100 ${isCollapsed ? 'px-0 lg:justify-center' : 'px-5'}`}>
          <div className="relative h-8 w-8 flex-shrink-0">
            <Image src="/images/logo-removebg-preview.png" alt="EscapeRoute" fill sizes="32px" className="object-contain" />
          </div>
          <span className={`text-lg font-bold text-slate-900 whitespace-nowrap ${isCollapsed ? 'lg:hidden' : 'block'}`}>
            EscapeRoute
          </span>
          <button
            className="lg:hidden ml-auto p-1 hover:bg-slate-100 rounded-lg transition-colors"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map(({ icon: Icon, label, path }) => {
            const active = isActive(path);
            return (
              <button
                type="button"
                key={path}
                onClick={() => handleNavClick(path)}
                title={isCollapsed ? label : undefined}
                className={`w-full flex items-center gap-3 py-2.5 rounded-xl transition-all ${
                  isCollapsed ? 'lg:h-11 lg:justify-center lg:px-0' : 'px-3'
                } ${
                  active
                    ? "bg-blue-50 text-blue-600"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className={`text-sm whitespace-nowrap ${active ? "font-semibold" : "font-medium"} ${isCollapsed ? 'lg:hidden' : ''}`}>
                  {label}
                </span>
                {label === "New Trip" && (
                  <span className={`ml-auto bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-md font-bold ${isCollapsed ? 'lg:hidden' : 'inline-flex'}`}>
                    NEW
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Section */}
        <div className="p-3 border-t border-slate-100">
          <div className={`flex items-center ${isCollapsed ? 'lg:flex-col lg:justify-center lg:gap-2' : 'gap-3'}`}>
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center flex-shrink-0">
              <span className="text-white font-semibold text-sm leading-none">{userInitials}</span>
            </div>

            <div className={`flex-1 min-w-0 ${isCollapsed ? 'lg:hidden' : 'flex flex-col'}`}>
              <div className="text-slate-900 truncate font-semibold text-sm">{username}</div>
              {userEmail && <div className="text-slate-400 truncate text-xs">{userEmail}</div>}
            </div>

            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              title="Sign out"
              className={`text-slate-400 hover:text-red-600 transition-colors flex-shrink-0 ${isCollapsed ? 'lg:p-2' : 'ml-3'}`}
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-300 ease-in-out ${isCollapsed ? 'lg:ml-20' : 'lg:ml-72'}`}>
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-100 flex items-center px-4 sm:px-6 gap-4 flex-shrink-0">
          <button 
            type="button"
            className="relative z-[60] flex p-2 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none"
            aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            {sidebarOpen ? <X className="w-5 h-5 text-slate-600" /> : <Menu className="w-5 h-5 text-slate-600" />}
          </button>

          {/* Search Bar - Desktop */}
          <div className="flex-1 max-w-md hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destinations, trips..."
              className="flex-1 bg-transparent outline-none text-slate-800 text-sm"
            />
          </div>

          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/create-trip")}
              className="hidden sm:flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> New Trip
            </button>

            <div className="relative notification-popover">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setNotificationsOpen((open) => !open);
                }}
                className="relative p-2 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-5 h-5 text-slate-600" />
                {!notificationRead && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-orange-500" />}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-100 bg-white p-4 shadow-xl z-50">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
                    {!notificationRead && (
                      <button
                        type="button"
                        onClick={markNotificationRead}
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                  <p className="mb-3 text-sm text-slate-700">Create your new trip!</p>
                  <Link
                    href="/create-trip"
                    onClick={() => {
                      markNotificationRead();
                      setNotificationsOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    New Trip <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>

            <div className="relative profile-dropdown">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setProfileOpen(!profileOpen);
                }}
                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center">
                  <span className="text-white font-bold text-sm">{userInitials}</span>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-slate-100 rounded-xl shadow-xl z-50 overflow-hidden">
                  {[
                    { icon: User, label: "Profile", action: () => router.push("/settings") },
                    { icon: Settings, label: "Settings", action: () => router.push("/settings") },
                    { icon: LogOut, label: "Sign Out", action: () => signOut({ callbackUrl: "/" }) },
                  ].map(({ icon: Icon, label, action }) => (
                    <button
                      type="button"
                      key={label}
                      onClick={() => { action(); setProfileOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-left transition-colors"
                    >
                      <Icon className="w-4 h-4 text-slate-500" />
                      <span className="text-slate-700 text-sm font-medium">{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Search Bar - Mobile */}
        <div className="sm:hidden p-4 bg-white border-b border-slate-100">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destinations, trips..."
              className="flex-1 bg-transparent outline-none text-slate-800 text-sm"
            />
          </div>
        </div>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
