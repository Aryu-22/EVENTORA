function FormInput({
  id,
  label,
  error,
  hint,
  as = "input",
  className = "",
  rightElement = null,
  children,
  ...props
}) {
  const baseControlClasses = `w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500 ${
    rightElement ? "pr-11" : ""
  } ${
    error
      ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
      : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
  } ${className}`;

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-slate-700"
        >
          {label}
        </label>
      )}

      <div className="relative mt-1.5">
        {as === "textarea" ? (
          <textarea
            id={id}
            aria-invalid={Boolean(error)}
            className={baseControlClasses}
            {...props}
          />
        ) : as === "select" ? (
          <select
            id={id}
            aria-invalid={Boolean(error)}
            className={baseControlClasses}
            {...props}
          >
            {children}
          </select>
        ) : (
          <input
            id={id}
            aria-invalid={Boolean(error)}
            className={baseControlClasses}
            {...props}
          />
        )}
        {rightElement}
      </div>

      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}

      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default FormInput;
