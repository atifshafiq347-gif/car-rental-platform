import { Link } from "react-router-dom";
import { FiArrowLeft, FiShield } from "react-icons/fi";
import Button from "./Button";

export default function InfoPage({ eyebrow, title, description, sections = [], cta }) {
  return (
    <main className="relative min-h-[70vh] overflow-hidden bg-slate-50 py-12 dark:bg-slate-950 sm:py-16">
      <div className="orb -left-20 top-10 h-64 w-64 bg-blue-300/40" />
      <div className="orb -right-16 bottom-0 h-72 w-72 bg-violet-300/30" />
      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300">
          <FiArrowLeft /> Back to home
        </Link>
        <div className="mt-6 rounded-[2rem] border border-slate-200/80 bg-white/90 p-7 shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:p-10">
          {eyebrow && (
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-blue-700 dark:text-blue-400">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-400">
              {description}
            </p>
          )}
          <div className="mt-8 space-y-6">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="font-display text-lg font-black text-slate-950 dark:text-white">
                  {section.title}
                </h2>
                <p className="mt-2 leading-7 text-slate-600 dark:text-slate-400">{section.body}</p>
              </section>
            ))}
          </div>
          {cta && (
            <div className="mt-8">
              <Link to={cta.to}>
                <Button>{cta.label}</Button>
              </Link>
            </div>
          )}
        </div>
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <FiShield className="text-emerald-500" /> DriveEasy · Verified &amp; secure
        </div>
      </div>
    </main>
  );
}
