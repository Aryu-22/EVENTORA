import EventCard from "./EventCard.jsx";

function EventGrid({
  events = [],
  isLoading = false,
  skeletonCount = 6,
  onBookingSuccess,
}) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading events"
        className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white animate-pulse"
          >
            <div className="aspect-[16/10] bg-slate-200" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-32 rounded bg-slate-200" />
              <div className="h-5 w-3/4 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-2/3 rounded bg-slate-100" />
              <div className="border-t border-slate-100 pt-4 flex gap-2">
                <div className="h-10 flex-1 rounded-lg bg-slate-200" />
                <div className="h-10 w-24 rounded-lg bg-slate-100" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((eventItem) => (
        <EventCard
          key={eventItem.id}
          event={eventItem}
          onBookingSuccess={onBookingSuccess}
        />
      ))}
    </div>
  );
}

export default EventGrid;
