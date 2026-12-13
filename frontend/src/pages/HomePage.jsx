import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  Compass,
  MoveUpRight,
  Sparkles,
} from "lucide-react";
import heroConcertStageImg from "../assets/images/hero-concert-stage.jpg";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import Pagination from "../components/common/Pagination.jsx";
import EventBanner from "../components/events/EventBanner.jsx";
import EventGrid from "../components/events/EventGrid.jsx";
import SearchBar from "../components/events/SearchBar.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { eventService } from "../services/eventService.js";
import { EVENT_CATEGORIES, PAGE_SIZE } from "../utils/constants.js";
import { parseApiError } from "../utils/errorUtils.js";

function HomePage() {
  const { isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [heroSearch, setHeroSearch] = useState("");
  const [events, setEvents] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const loadUpcomingEvents = useCallback(async (pageNumber = 1, signal) => {
    setIsLoading(true);
    setApiError("");
    try {
      const data = await eventService.getEvents(
        { ordering: "event_datetime", page: pageNumber },
        signal ? { signal } : {}
      );
      const items = Array.isArray(data?.results)
        ? data.results
        : Array.isArray(data)
          ? data
          : [];
      setEvents(items);
      setTotalCount(typeof data?.count === "number" ? data.count : items.length);
      setHasNext(Boolean(data?.next));
      setHasPrevious(Boolean(data?.previous));
    } catch (error) {
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        return;
      }
      const parsed = parseApiError(error, "Unable to load upcoming events right now.");
      setApiError(parsed.message);
      setEvents([]);
      setTotalCount(0);
      setHasNext(false);
      setHasPrevious(false);
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }
    if (!isAuthenticated) {
      setEvents([]);
      setTotalCount(0);
      setHasNext(false);
      setHasPrevious(false);
      setApiError("");
      setIsLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    loadUpcomingEvents(currentPage, controller.signal);
    return () => controller.abort();
  }, [authLoading, isAuthenticated, currentPage, loadUpcomingEvents]);

  function handleHeroSearchSubmit(rawQuery) {
    const query = String(rawQuery || "").trim();
    navigate(query ? `/events?search=${encodeURIComponent(query)}` : "/events");
  }

  return (
    <div>
      <section className="eventora-home-hero relative overflow-hidden">
        <div className="eventora-grid-paper pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-24">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#ed604d]/25 bg-white/70 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              The city is your stage
            </p>
            <h1 className="mt-6 max-w-3xl text-5xl font-extrabold leading-[.98] tracking-[-.055em] text-slate-900 sm:text-6xl lg:text-7xl">
              Discover Events.
              <span className="mt-2 block font-semibold italic text-amber-600">
                Book Experiences.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Find the moments worth leaving home for. Explore live music,
              thought-provoking talks, match-day energy and more.
            </p>
            <div className="mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_20px_50px_-36px_rgba(16,33,27,.45)]">
              <SearchBar
                id="hero-search-input"
                label="Search upcoming events"
                hideLabel
                value={heroSearch}
                onChange={setHeroSearch}
                onSubmit={handleHeroSearchSubmit}
                placeholder="Search concerts, venues, conferences, or theatre..."
                buttonLabel="Search Events"
                variant="light"
              />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                Explore Events <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/register"
                  className="text-sm font-bold text-slate-700 transition hover:text-amber-700"
                >
                  Create a free account <MoveUpRight className="ml-1 inline h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
            <div className="mt-12 flex items-center gap-3 border-t border-slate-200/80 pt-5 text-xs font-semibold uppercase tracking-[0.13em] text-slate-500">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </span>
              Real events · Live seat availability · Easy booking
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[530px] lg:ml-auto">
            <div className="absolute -left-7 top-12 z-10 hidden rotate-[-8deg] rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-lg sm:block">
              MAKE IT A NIGHT
            </div>
            <div className="eventora-hero-art relative aspect-[4/4.7] overflow-hidden rounded-[2rem] border-[10px] border-white bg-slate-900 sm:aspect-[4/4.2]">
              <img
                src={heroConcertStageImg}
                alt="Live performance stage glowing beneath evening lights"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/5 to-transparent" aria-hidden="true" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Find your next favorite</p>
                <p className="mt-2 max-w-sm font-display text-3xl font-bold leading-tight sm:text-4xl">
                  The best stories happen out there.
                </p>
              </div>
            </div>
            <div className="absolute -bottom-5 -right-2 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:-right-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e5eee8] text-slate-800">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xs font-semibold text-slate-500">A world of experiences</span>
                <span className="block font-display text-lg font-bold text-slate-900">One place to find them</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Handpicked for your calendar</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Upcoming events</h2>
            <p className="mt-2 text-sm text-slate-600">
              {totalCount > 0
                ? `${totalCount} upcoming ${totalCount === 1 ? "event" : "events"} open for booking.`
                : "Live events appear here as schedules open."}
            </p>
          </div>
          <Link to="/events" className="group inline-flex items-center gap-2 self-start text-sm font-bold text-slate-800 hover:text-amber-700 sm:self-auto">
            Browse all events
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 transition group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-white">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="mt-8">
          {authLoading || isLoading ? (
            <EventGrid isLoading skeletonCount={6} />
          ) : !isAuthenticated ? (
            <EmptyState
              title="Sign in to view upcoming events"
              description="Create a free Eventora account or sign in to browse live upcoming events, check real-time seat availability, and book tickets."
              secondaryAction={
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
                  >
                    Sign in <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:border-slate-900"
                  >
                    Create account
                  </Link>
                </div>
              }
            />
          ) : apiError ? (
            <ErrorState
              title="Could not load upcoming events"
              description={apiError}
              onAction={() => loadUpcomingEvents(currentPage)}
            />
          ) : events.length === 0 ? (
            <EmptyState
              title="No upcoming events available yet"
              description="New concerts, conferences, sports fixtures, and theatre shows will appear here as soon as they are published."
              secondaryAction={
                <Link to="/events" className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800">
                  Open Events Explorer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
          ) : (
            <>
              <EventGrid events={events} onBookingSuccess={() => loadUpcomingEvents(currentPage)} />
              <Pagination
                currentPage={currentPage}
                totalCount={totalCount}
                pageSize={PAGE_SIZE}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                onPageChange={setCurrentPage}
              />
            </>
          )}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Pick your kind of night</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Browse by category</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-slate-600">From front-row music to the final whistle, find an experience that feels like you.</p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {EVENT_CATEGORIES.map((category, index) => (
              <Link
                key={category.value}
                to={`/events?category=${category.value}`}
                className="eventora-category-card group relative min-h-56 overflow-hidden rounded-2xl bg-slate-900"
              >
                <EventBanner category={category.value} size="category" />
                <div className="absolute inset-0 z-10 flex flex-col justify-end bg-gradient-to-t from-slate-950/90 via-slate-950/10 to-transparent p-5 text-white">
                  <span className="mb-2 text-[10px] font-bold tracking-[0.2em] text-amber-300">0{index + 1} / EVENTORA</span>
                  <h3 className="font-display text-xl font-bold group-hover:text-amber-300">{category.label}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/75">{category.description}</p>
                  <span className="mt-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/40 transition group-hover:border-amber-400 group-hover:bg-amber-500 group-hover:text-slate-950">
                    <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#152b24] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8 lg:py-14">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Your next story starts here</p>
            <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {isAuthenticated ? "Your plans, all in one place." : "Make a little room for remarkable."}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
              {isAuthenticated
                ? "Review your tickets, check event details, and manage eligible cancellations."
                : "Create an account to book tickets and keep every upcoming experience together."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {isAuthenticated ? (
              <>
                <Link to="/my-bookings" className="rounded-full bg-amber-500 px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400">My Bookings</Link>
                {isAdmin && <Link to="/admin" className="rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white hover:bg-white/10">Admin Dashboard</Link>}
              </>
            ) : (
              <>
                <Link to="/register" className="rounded-full bg-amber-500 px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400">Create account</Link>
                <Link to="/login" className="rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white hover:bg-white/10">Sign in</Link>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
