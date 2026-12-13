import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  EVENT_CATEGORIES,
  EVENT_ORDERING_OPTIONS,
} from "../../utils/constants.js";
import SearchBar from "./SearchBar.jsx";

function EventFilters({
  searchValue,
  onSearchChange,
  filters,
  onFilterChange,
  onClearFilters,
  hasActiveFilters,
  validationErrors = {},
}) {
  return (
    <section
      aria-label="Search and filter events"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <div className="flex-1">
          <SearchBar
            id="event-search"
            label="Search events"
            value={searchValue}
            onChange={onSearchChange}
            placeholder="Search by event name, venue, category, or description"
          />
        </div>

        <div className="w-full lg:w-56">
          <label
            htmlFor="event-ordering"
            className="block text-sm font-medium text-slate-700"
          >
            Sort by
          </label>
          <select
            id="event-ordering"
            name="ordering"
            value={filters.ordering}
            onChange={(event) => onFilterChange("ordering", event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 transition-colors focus:border-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#0B1120]/15"
          >
            {EVENT_ORDERING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refine results</span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 transition-colors hover:text-amber-900 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="event-category"
              className="block text-xs font-medium text-slate-600"
            >
              Category
            </label>
            <select
              id="event-category"
              name="category"
              value={filters.category}
              onChange={(event) =>
                onFilterChange("category", event.target.value)
              }
              aria-invalid={Boolean(validationErrors.category)}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 ${
                validationErrors.category
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            {validationErrors.category && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {validationErrors.category}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-start-date"
              className="block text-xs font-medium text-slate-600"
            >
              Start date
            </label>
            <input
              id="event-start-date"
              name="start_date"
              type="date"
              value={filters.start_date}
              onChange={(event) =>
                onFilterChange("start_date", event.target.value)
              }
              aria-invalid={Boolean(validationErrors.start_date)}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 ${
                validationErrors.start_date
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            />
            {validationErrors.start_date && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {validationErrors.start_date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-end-date"
              className="block text-xs font-medium text-slate-600"
            >
              End date
            </label>
            <input
              id="event-end-date"
              name="end_date"
              type="date"
              value={filters.end_date}
              onChange={(event) =>
                onFilterChange("end_date", event.target.value)
              }
              aria-invalid={Boolean(validationErrors.end_date)}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 ${
                validationErrors.end_date
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            />
            {validationErrors.end_date && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {validationErrors.end_date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-min-price"
              className="block text-xs font-medium text-slate-600"
            >
              Min price (INR)
            </label>
            <input
              id="event-min-price"
              name="min_price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={filters.min_price}
              onChange={(event) =>
                onFilterChange("min_price", event.target.value)
              }
              placeholder="0.00"
              aria-invalid={Boolean(validationErrors.min_price)}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                validationErrors.min_price
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            />
            {validationErrors.min_price && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {validationErrors.min_price}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="event-max-price"
              className="block text-xs font-medium text-slate-600"
            >
              Max price (INR)
            </label>
            <input
              id="event-max-price"
              name="max_price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={filters.max_price}
              onChange={(event) =>
                onFilterChange("max_price", event.target.value)
              }
              placeholder="Any"
              aria-invalid={Boolean(validationErrors.max_price)}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                validationErrors.max_price
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            />
            {validationErrors.max_price && (
              <p className="mt-1 text-xs text-red-700" role="alert">
                {validationErrors.max_price}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default EventFilters;
