import { useState } from "react";
import { Drama, Music, Presentation, Sparkles, Trophy } from "lucide-react";
import catConcertImg from "../../assets/images/cat-concert.jpg";
import catConferenceImg from "../../assets/images/cat-conference.jpg";
import catOtherImg from "../../assets/images/cat-other.jpg";
import catSportsImg from "../../assets/images/cat-sports.jpg";
import catTheatreImg from "../../assets/images/cat-theatre.jpg";

export const CATEGORY_VISUALS = {
  CONCERT: {
    image: catConcertImg,
    alt: "Intimate live concert stage illuminated with warm spotlights",
    bg: "bg-slate-900",
    accent: "text-amber-300",
    Icon: Music,
  },
  CONFERENCE: {
    image: catConferenceImg,
    alt: "Modern architectural auditorium keynote hall with timber slats",
    bg: "bg-slate-900",
    accent: "text-sky-300",
    Icon: Presentation,
  },
  SPORTS: {
    image: catSportsImg,
    alt: "Floodlit modern sports stadium pitch at dusk",
    bg: "bg-slate-900",
    accent: "text-emerald-300",
    Icon: Trophy,
  },
  THEATRE: {
    image: catTheatreImg,
    alt: "Grand performing arts theatre stage with golden footlights",
    bg: "bg-stone-900",
    accent: "text-amber-300",
    Icon: Drama,
  },
  OTHER: {
    image: catOtherImg,
    alt: "Contemporary cultural pavilion and exhibition hall",
    bg: "bg-slate-900",
    accent: "text-slate-200",
    Icon: Sparkles,
  },
};

function EventBanner({ category, eventCode, size = "card" }) {
  const key = String(category || "OTHER").toUpperCase();
  const visual = CATEGORY_VISUALS[key] || CATEGORY_VISUALS.OTHER;
  const Icon = visual.Icon;
  const [imgFailed, setImgFailed] = useState(false);

  const heightClasses =
    size === "hero"
      ? "h-64 sm:h-80 lg:h-96"
      : size === "category"
        ? "h-56"
        : "aspect-[16/10]";

  return (
    <div
      className={`relative overflow-hidden ${visual.bg} ${heightClasses} select-none`}
    >
      {!imgFailed && visual.image ? (
        <img
          src={visual.image}
          alt={visual.alt}
          referrerPolicy="no-referrer"
          loading={size === "hero" ? "eager" : "lazy"}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0B1120] via-slate-800 to-slate-900">
          <Icon className={`h-10 w-10 opacity-40 ${visual.accent}`} aria-hidden="true" />
        </div>
      )}

      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/85 via-[#0B1120]/25 to-transparent"
        aria-hidden="true"
      />

      {eventCode && (
        <div className="absolute bottom-3.5 right-4 z-10 font-mono text-xs font-medium tracking-wider text-white/90 tabular-nums">
          {eventCode}
        </div>
      )}
    </div>
  );
}

export default EventBanner;
