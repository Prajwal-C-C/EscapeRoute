"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  MapPin, Zap, Star, Users, ArrowRight, CheckCircle,
  Globe, Route, Clock, Shield, ChevronRight
} from "lucide-react";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Modal } from "@/components/ui/Modal";
import { AuthModal } from "@/components/auth/AuthModal";

// --- Data Constants ---
const DEST_IMAGES = [
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600&h=400&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&h=400&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=600&h=400&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&h=400&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1555993539-1732b0258235?w=600&h=400&fit=crop&auto=format",
];

const destinations = [
  { name: "Santorini", country: "Greece", rating: 4.9, trips: "12.4k", image: DEST_IMAGES[0] },
  { name: "Kyoto", country: "Japan", rating: 4.8, trips: "9.8k", image: DEST_IMAGES[1] },
  { name: "Tokyo", country: "Japan", rating: 4.9, trips: "18.2k", image: DEST_IMAGES[2] },
  { name: "Bali", country: "Indonesia", rating: 4.7, trips: "15.1k", image: DEST_IMAGES[3] },
  { name: "Paris", country: "France", rating: 4.8, trips: "21.3k", image: DEST_IMAGES[4] },
  { name: "Maldives", country: "South Asia", rating: 4.9, trips: "8.6k", image: DEST_IMAGES[5] },
];

const features = [
  { icon: Zap, title: "AI-Powered Itineraries", desc: "Generate optimized day-wise travel plans in seconds with smart route ordering." },
  { icon: Route, title: "Route Optimization", desc: "Minimize travel distance and time between attractions for maximum efficiency." },
  { icon: Globe, title: "Smart Discovery", desc: "Automatically uncover hidden gems, landmarks, restaurants, and local favorites." },
  { icon: Clock, title: "Time-Aware Planning", desc: "Respects opening hours, peak times, and your personal daily schedule preferences." },
  { icon: Users, title: "Collaborative Trips", desc: "Plan and share itineraries with friends and family in real time." },
  { icon: Shield, title: "Offline Access", desc: "Download your itinerary and maps for offline use when you're on the go." },
];

const steps = [
  { num: "01", title: "Enter Destination", desc: "Search any city or region worldwide and set your travel dates." },
  { num: "02", title: "Pick Interests", desc: "Choose from nature, food, culture, adventure, shopping, and more." },
  { num: "03", title: "Set Preferences", desc: "Define budget, transport mode, daily start/end time, and pace." },
  { num: "04", title: "Get Your Route", desc: "Receive a fully optimized day-by-day itinerary with interactive map." },
];

const testimonials = [
  {
    name: "Sarah Kim", role: "Digital Nomad", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=80&h=80&fit=crop&auto=format",
    text: "EscapeRoute planned our entire 10-day Japan trip in under 3 minutes. The route optimization saved us hours of back-and-forth travel. Absolutely incredible.",
  },
  {
    name: "Marco Rivera", role: "Travel Blogger", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&auto=format",
    text: "The AI recommendations found spots I never would have discovered on my own. Bali trip was a revelation — hidden temples, local warungs, everything perfectly timed.",
  },
  {
    name: "Aisha Patel", role: "Family Traveler", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&auto=format",
    text: "Planning a family trip used to take weeks. EscapeRoute made it a 5-minute task. The kids-friendly filtering and restaurant suggestions were spot on.",
  },
];

// --- Main Components ---

function LandingContent() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState("");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(() => searchParams.get("showLogin") === "true");
  const [isLoginMode, setIsLoginMode] = useState(true);

  const openAuthModal = (mode: 'login' | 'signup') => {
    setIsLoginMode(mode === 'login');
    setIsAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-white">
      <main className="flex min-h-svh items-center justify-center bg-[#48a69e] px-3 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-7">
        <section
          aria-labelledby="hero-heading"
          className="relative mx-auto flex min-h-[600px] w-full max-w-[1500px] items-center overflow-hidden bg-slate-950 text-white shadow-[0_30px_70px_rgba(12,55,53,0.35)] sm:min-h-[min(74svh,780px)]"
        >
          <Image
            src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=2000&h=1300&fit=crop&auto=format"
            alt="A scenic road winding through the mountains"
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,20,25,0.86)_0%,rgba(5,25,30,0.68)_43%,rgba(5,25,30,0.24)_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#062b29]/65 via-transparent to-slate-950/25" />
          <div aria-hidden="true" className="absolute inset-y-24 left-7 hidden w-px bg-white/30 lg:block">
            <span className="absolute -left-[5px] top-[15%] h-3 w-3 rounded-full border border-white bg-white/80" />
            <span className="absolute -left-[5px] top-1/2 h-3 w-3 rounded-full border border-white bg-white/30" />
            <span className="absolute -left-[5px] bottom-[15%] h-3 w-3 rounded-full border border-white bg-white/30" />
          </div>

          <Header />

          <div className="relative z-10 mx-auto grid w-full max-w-[1380px] items-center gap-7 px-5 pb-6 pt-24 sm:gap-10 sm:px-10 sm:pb-8 sm:pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:px-16 lg:pb-12 lg:pt-24">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 backdrop-blur-sm sm:mb-6">
                <Zap className="h-4 w-4 text-amber-300" />
                <span className="text-sm font-semibold text-white">AI-Powered Travel Planning</span>
              </div>
              <h1 id="hero-heading" className="mb-4 max-w-xl text-4xl font-black leading-[0.98] tracking-[-0.045em] text-white sm:mb-5 sm:text-6xl lg:text-7xl">
                Plan Smarter.<br />
                <span className="text-[#9ce2d5]">Travel Better.</span>
              </h1>
              <p className="mb-5 max-w-lg text-base leading-6 text-white/80 sm:mb-8 sm:leading-7 sm:text-lg">
                Generate optimized travel itineraries in seconds. Discover attractions, plan routes, and explore the world effortlessly.
              </p>

              <div className="flex max-w-xl flex-col gap-3 rounded-2xl border border-white/20 bg-white/10 p-2 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center">
                <div className="flex min-h-12 flex-1 items-center gap-3 px-3">
                  <MapPin className="h-5 w-5 shrink-0 text-[#9ce2d5]" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Where do you want to go?"
                    aria-label="Where do you want to go?"
                    className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/65"
                    onKeyDown={e => e.key === "Enter" && openAuthModal('signup')}
                  />
                </div>
                <button
                  onClick={() => openAuthModal('signup')}
                  className="flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#327db5] px-6 font-bold text-white transition-colors hover:bg-[#286b9d]"
                >
                  Start Planning <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-9 gap-y-3 sm:mt-9 sm:gap-y-4">
                {[["50k+", "Routes Created"], ["195+", "Countries"], ["4.9★", "App Rating"]].map(([val, label]) => (
                  <div key={label}>
                    <div className="text-xl font-extrabold text-white sm:text-2xl">{val}</div>
                    <div className="text-xs text-white/65">{label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:pl-4">
              <div className="mb-3 flex items-end justify-between gap-4 sm:mb-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/65 sm:text-xs">Find your next escape</p>
                  <h2 className="mt-1 text-xl font-bold text-white sm:mt-2 sm:text-3xl">Popular destinations</h2>
                </div>
                <a href="#destinations" className="mb-1 hidden items-center gap-2 text-sm font-semibold text-white/80 transition-colors hover:text-white sm:inline-flex">
                  View all <ArrowRight className="h-4 w-4" />
                </a>
              </div>
              <div className="grid grid-cols-2 items-start gap-4 sm:gap-5">
                {destinations.slice(0, 2).map((destination, index) => (
                  <button
                    key={destination.name}
                    type="button"
                    onClick={() => {
                      setSearch(destination.name);
                      openAuthModal("signup");
                    }}
                    className={`group relative h-36 overflow-hidden rounded-xl border border-white/20 bg-slate-800 text-left shadow-2xl transition-transform duration-300 hover:-translate-y-1 sm:h-72 ${index === 1 ? "mt-6 sm:mt-14" : ""}`}
                    aria-label={`Plan a trip to ${destination.name}, ${destination.country}`}
                  >
                    <Image
                      src={destination.image}
                      alt={`${destination.name}, ${destination.country}`}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 25vw, 50vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/10 to-slate-950/20" />
                    <span className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-lg">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    </span>
                    <span className="absolute inset-x-4 bottom-4 text-white">
                      <span className="block text-lg font-bold sm:text-xl">{destination.name}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-xs text-white/75 sm:text-sm">
                        <span>{destination.country} · {destination.rating}★</span>
                        <span>{destination.trips} trips</span>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Travel planning, simplified</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-slate-900">Everything for a better trip</h2>
            <p className="mt-4 text-slate-600">Build a plan around your destination, dates, interests, and travel style.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, desc }) => (
              <article key={title} className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
                <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><Icon className="h-5 w-5" /></span>
                <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="bg-slate-50 py-24">
        <div id="demo" className="max-w-7xl mx-auto scroll-mt-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <p className="text-sm font-bold uppercase tracking-widest text-teal-600">Four simple steps</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-slate-900">From idea to itinerary</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <article key={step.num} className="rounded-2xl bg-white p-6 shadow-sm">
                <span className="text-3xl font-black text-blue-100">{step.num}</span>
                <h3 className="mt-4 font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{step.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="destinations" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
            <div><p className="text-sm font-bold uppercase tracking-widest text-blue-600">Get inspired</p><h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900">Popular destinations</h2></div>
            <button onClick={() => openAuthModal("signup")} className="inline-flex items-center gap-2 font-semibold text-blue-700">Plan your own trip <ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((destination) => (
              <button key={destination.name} onClick={() => { setSearch(destination.name); openAuthModal("signup"); }} className="group relative h-64 overflow-hidden rounded-2xl text-left">
                <Image src={destination.image} alt={`${destination.name}, ${destination.country}`} fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                  <span><span className="block text-xl font-bold">{destination.name}</span><span className="text-sm text-white/80">{destination.country}</span></span>
                  <span className="flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-sm"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{destination.rating}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-slate-900 to-blue-900 py-24 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12"><p className="text-sm font-bold uppercase tracking-widest text-teal-300">Traveler stories</p><h2 className="mt-3 text-3xl md:text-4xl font-extrabold">Made for curious travelers</h2></div>
          <div className="grid gap-5 lg:grid-cols-3">
            {testimonials.map((testimonial) => (
              <article key={testimonial.name} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <div className="mb-4 flex gap-1 text-amber-400">{Array.from({ length: 5 }, (_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
                <p className="leading-7 text-slate-100">“{testimonial.text}”</p>
                <div className="mt-6 flex items-center gap-3"><Image src={testimonial.avatar} alt="" width={44} height={44} unoptimized className="h-11 w-11 rounded-full object-cover" /><div><p className="font-bold">{testimonial.name}</p><p className="text-sm text-slate-300">{testimonial.role}</p></div></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20 bg-white">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle className="h-6 w-6" /></span>
          <h2 className="mt-5 text-3xl md:text-4xl font-extrabold text-slate-900">Your next adventure starts here</h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">Create an account to save trips and build a personalized itinerary for your next destination.</p>
          <button onClick={() => openAuthModal("signup")} className="mt-8 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition-colors hover:bg-blue-700">Start planning <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <Footer />

      {/* Auth Modal */}
      <Modal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)}>
        <AuthModal
          isLogin={isLoginMode}
          onClose={() => setIsAuthModalOpen(false)}
          onToggleMode={() => setIsLoginMode(!isLoginMode)}
        />
      </Modal>
    </div>
  );
}

// Wrap in Suspense to support useSearchParams in Next.js 16+
export default function LandingPage() {
  return (
    <Suspense fallback={null}>
      <LandingContent />
    </Suspense>
  );
}
