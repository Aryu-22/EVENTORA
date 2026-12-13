import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-lg px-4 py-24 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-amber-700">404</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        The page you requested does not exist or may have moved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return Home
        </Link>
        <Link
          to="/events"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Explore Events
        </Link>
      </div>
    </section>
  );
}

export default NotFoundPage;
