import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Ticket } from "lucide-react";
import FormInput from "../../components/common/FormInput.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { parseApiError } from "../../utils/errorUtils.js";
import { getSafeRedirectPath } from "../../utils/formatters.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const registeredEmail = location.state?.registeredEmail || "";
  const registrationSuccess = Boolean(location.state?.registrationSuccess);

  const [formValues, setFormValues] = useState({
    email: registeredEmail,
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (formError) {
      setFormError("");
    }
  }

  function validateForm() {
    const errors = {};
    const email = formValues.email.trim();
    if (!email) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.email = "Enter a valid email address.";
    }
    if (!formValues.password) {
      errors.password = "Password is required.";
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Please fix the highlighted fields and try again.");
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});
    setFormError("");

    try {
      const authenticatedUser = await login({
        email: formValues.email.trim(),
        password: formValues.password,
      });

      toast.success(
        `Welcome back${
          authenticatedUser?.first_name ? `, ${authenticatedUser.first_name}` : ""
        }.`
      );

      const defaultDestination =
        authenticatedUser?.role === "ADMIN" ? "/admin" : "/";
      const rawFrom = location.state?.from
        ? `${location.state.from.pathname || defaultDestination}${
            location.state.from.search || ""
          }`
        : "";
      const destination = rawFrom
        ? getSafeRedirectPath(rawFrom, defaultDestination)
        : defaultDestination;

      navigate(destination, { replace: true });
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Invalid email or password. Please try again."
      );
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
        {/* Left Obsidian Brand Panel */}
        <div className="flex flex-col justify-between bg-[#0B1120] p-8 text-white lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-white">
              Welcome back to Eventora
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Sign in to book upcoming concerts, conferences, sports fixtures,
              and theatre shows, and view or cancel your active tickets anytime.
            </p>
          </div>
          <p className="mt-8 border-t border-slate-800 pt-6 text-xs text-slate-400">
            Discover Events. Book Experiences.
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Sign in to your account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter your registered email address and password.
          </p>

          {registrationSuccess && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                Your account has been created. Sign in with your email and
                password.
              </span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <FormInput
              id="login-email"
              name="email"
              type="email"
              label="Email address"
              autoComplete="email"
              required
              value={formValues.email}
              onChange={handleChange}
              placeholder="you@example.com"
              error={fieldErrors.email}
            />

            <FormInput
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              autoComplete="current-password"
              required
              value={formValues.password}
              onChange={handleChange}
              placeholder="Enter your password"
              error={fieldErrors.password}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-[#0B1120] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to Eventora?{" "}
            <Link
              to="/register"
              className="font-semibold text-amber-700 hover:text-amber-900"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export default LoginPage;
