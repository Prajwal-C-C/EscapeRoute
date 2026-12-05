import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3, MapPin, Plane, Sparkles } from "lucide-react";
import { DestinationActions } from "@/components/discover/DestinationActions";
import { DestinationImage } from "@/components/discover/DestinationImage";
import { getDestinationBySlug } from "@/data/destinations";

export default async function DestinationDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const destination = getDestinationBySlug(slug);
  if (!destination) notFound();

  return (
    <article className="bg-white">
      <section className="relative isolate h-[55vh] min-h-[420px] max-h-[720px] overflow-hidden bg-slate-900">
        <DestinationImage
          src={destination.mainImage}
          alt={`${destination.name}, ${destination.state}`}
          sizes="100vw"
          priority
          position="absolute"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-slate-950/20" />
        <div className="absolute inset-x-0 top-0 mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-12">
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/20 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-slate-950/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Discover
          </Link>
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 pb-8 sm:px-8 sm:pb-12 lg:px-12">
          <div className="max-w-3xl">
            <div className="mb-4 flex flex-wrap gap-2">
              {destination.categories.map((category) => (
                <span key={category} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                  {category}
                </span>
              ))}
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">{destination.name}</h1>
            <p className="mt-3 flex items-center gap-2 text-base text-slate-100 sm:text-lg">
              <MapPin className="h-5 w-5" aria-hidden="true" />
              {destination.state}, India
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">{destination.description}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-12">
        <div className="space-y-12">
          <section>
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-blue-700">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              The overview
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">About {destination.name}</h2>
            <p className="mt-4 text-base leading-8 text-slate-600">{destination.overview}</p>
            <p className="mt-3 text-base leading-8 text-slate-600">{destination.about}</p>
          </section>

          <section>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Top attractions</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {destination.topAttractions.map((attraction, index) => (
                <div key={attraction} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-800">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="font-semibold text-slate-800">{attraction}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Things to do</h2>
            <ul className="mt-5 space-y-3">
              {destination.thingsToDo.map((activity) => (
                <li key={activity} className="flex items-start gap-3 text-base leading-7 text-slate-600">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                  {activity}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">A closer look</h2>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">
              {destination.gallery.map((image, index) => (
                <DestinationImage
                  key={image}
                  src={image}
                  alt={`${destination.name} travel inspiration ${index + 1}`}
                  sizes="(max-width: 640px) 50vw, 35vw"
                  className={`h-40 rounded-2xl sm:h-64 ${index === 0 ? "col-span-2" : ""}`}
                />
              ))}
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-5 lg:sticky lg:top-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Plan your visit</h2>
            <div className="mt-5 space-y-5">
              <div className="flex gap-3">
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Best time to visit</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{destination.bestTimeToVisit}</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Recommended duration</p>
                  <p className="mt-1 text-sm text-slate-600">{destination.recommendedDuration}</p>
                </div>
              </div>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-5">
              <DestinationActions destination={destination} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-lg font-bold text-slate-900">Getting there</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="flex items-center gap-2 font-semibold text-slate-800">
                  <Plane className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  Nearest airport
                </dt>
                <dd className="mt-1 leading-6 text-slate-600">{destination.travelInformation.nearestAirport}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Railway</dt>
                <dd className="mt-1 leading-6 text-slate-600">{destination.travelInformation.nearestRailwayStation}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Getting around</dt>
                <dd className="mt-1 leading-6 text-slate-600">{destination.travelInformation.localTransport}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </article>
  );
}
