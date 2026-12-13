import { Search } from "lucide-react";

function SearchBar({
  id = "event-search",
  label = "Search events",
  hideLabel = false,
  value,
  onChange,
  onSubmit,
  placeholder = "Search by event name, venue, category, or description",
  buttonLabel = "",
  variant = "light",
}) {
  const isDark = variant === "dark";

  const content = (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1">
        <Search
          className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
            isDark ? "text-slate-400" : "text-slate-400"
          }`}
          aria-hidden="true"
        />
        <label
          htmlFor={id}
          className={
            hideLabel
              ? "sr-only"
              : "mb-1.5 block text-sm font-medium text-slate-700"
          }
        >
          {label}
        </label>
        <input
          id={id}
          name="search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-xl border py-3 pl-10 pr-4 text-sm transition-colors focus:outline-none focus:ring-2 ${
            isDark
              ? "border-slate-700 bg-slate-900/90 text-white placeholder:text-slate-400 focus:border-amber-400 focus:ring-amber-400/20"
              : "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
          }`}
        />
      </div>

      {buttonLabel && (
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {buttonLabel}
        </button>
      )}
    </div>
  );

  if (onSubmit) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(value);
        }}
        role="search"
        aria-label={label}
      >
        {content}
      </form>
    );
  }

  return content;
}

export default SearchBar;
