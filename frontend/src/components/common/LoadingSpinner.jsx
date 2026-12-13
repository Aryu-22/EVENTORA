function LoadingSpinner({ fullPage = false, label = "Loading..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${
        fullPage ? "min-h-[60vh] px-4" : "py-14 px-4"
      }`}
    >
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export default LoadingSpinner;
