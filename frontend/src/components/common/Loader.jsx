export default function Loader({ label = "Loading…", fullScreen = false, className = "" }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${fullScreen ? "min-h-[50vh]" : "py-8"} ${className}`} role="status" aria-live="polite">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-blue-700 border-r-transparent" aria-hidden="true" />
      <span className="text-sm text-slate-600">{label}</span>
    </div>
  );
}
