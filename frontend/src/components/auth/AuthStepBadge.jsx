import { FiCheckCircle } from "react-icons/fi";

export default function AuthStepBadge({ active, done, number, label }) {
  return (
    <div
      className={`flex items-center gap-2 text-xs font-bold ${
        active || done
          ? "text-blue-700 dark:text-blue-300"
          : "text-slate-400 dark:text-slate-500"
      }`}
    >
      <span
        className={`grid h-6 w-6 place-items-center rounded-full text-[11px] ${
          done
            ? "bg-emerald-500 text-white"
            : active
              ? "bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/30"
              : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        }`}
      >
        {done ? <FiCheckCircle size={13} /> : number}
      </span>
      {label}
    </div>
  );
}
