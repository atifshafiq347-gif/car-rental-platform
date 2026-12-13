import { forwardRef } from "react";

const variants = {
  primary:
    "bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 text-white shadow-lg shadow-blue-600/25 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-600/35 hover:brightness-110 focus-visible:ring-blue-500",
  secondary:
    "border border-slate-200 bg-white/90 text-slate-700 shadow-sm backdrop-blur hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:text-blue-800 focus-visible:ring-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800",
  danger:
    "bg-gradient-to-br from-red-500 to-rose-700 text-white shadow-lg shadow-red-600/25 hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-red-500",
};

const Button = forwardRef(function Button(
  { children, variant = "primary", className = "", type = "button", loading = false, disabled = false, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:brightness-100 ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {loading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </button>
  );
});

export default Button;
