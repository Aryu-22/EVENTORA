import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertCircle, Eye, EyeOff, Ticket } from "lucide-react";
import FormInput from "../../components/common/FormInput.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { parseApiError } from "../../utils/errorUtils.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Registration page matching backend UserRegistrationSerializer:
 * first_name, last_name, username, email, password, confirm_password.
 * Never exposes or submits administrator role fields.
 */
function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formValues, setFormValues] = useState({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    password: "",
    confirm_password: "",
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
    if (!formValues.first_name.trim()) {
      errors.first_name = "First name is required.";
    }
    if (!formValues.last_name.trim()) {
      errors.last_name = "Last name is required.";
    }
    if (!formValues.username.trim()) {
      errors.username = "Username is required.";
    }
    if (!formValues.email.trim()) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(formValues.email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (!formValues.password) {
      errors.password = "Password is required.";
    } else if (formValues.password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
    }
    if (!formValues.confirm_password) {
      errors.confirm_password = "Please confirm your password.";
    } else if (formValues.password !== formValues.confirm_password) {
      errors.confirm_password = "Passwords do not match.";
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Please fix the highlighted fields before continuing.");
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});
    setFormError("");

    try {
      const email = formValues.email.trim();
      const response = await register({
        first_name: formValues.first_name.trim(),
        last_name: formValues.last_name.trim(),
        username: formValues.username.trim(),
        email,
        password: formValues.password,
        confirm_password: formValues.confirm_password,
      });

      toast.success(
        response?.message || "Account created successfully. Please sign in."
      );

      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: email,
          registrationSuccess: true,
        },
      });
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to complete registration. Please check your details and try again."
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
              Join Eventora
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Create your member account to reserve seats instantly, view
              historical ticket receipts, and manage cancellations before events
              begin.
            </p>
          </div>
          <p className="mt-8 border-t border-slate-800 pt-6 text-xs text-slate-400">
            Accounts are registered as standard Eventora members.
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Create your Eventora account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Complete the fields below to register.
          </p>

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

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                id="register-first-name"
                name="first_name"
                type="text"
                label="First name"
                autoComplete="given-name"
                required
                value={formValues.first_name}
                onChange={handleChange}
                placeholder="Aarav"
                error={fieldErrors.first_name}
              />
              <FormInput
                id="register-last-name"
                name="last_name"
                type="text"
                label="Last name"
                autoComplete="family-name"
                required
                value={formValues.last_name}
                onChange={handleChange}
                placeholder="Sharma"
                error={fieldErrors.last_name}
              />
            </div>

            <FormInput
              id="register-username"
              name="username"
              type="text"
              label="Username"
              autoComplete="username"
              required
              value={formValues.username}
              onChange={handleChange}
              placeholder="aarav_sharma"
              error={fieldErrors.username}
            />

            <FormInput
              id="register-email"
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
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              autoComplete="new-password"
              required
              value={formValues.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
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

            <FormInput
              id="register-confirm-password"
              name="confirm_password"
              type={showPassword ? "text" : "password"}
              label="Confirm password"
              autoComplete="new-password"
              required
              value={formValues.confirm_password}
              onChange={handleChange}
              placeholder="Re-enter your password"
              error={fieldErrors.confirm_password}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-semibold text-amber-700 hover:text-amber-900"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export default RegisterPage;
