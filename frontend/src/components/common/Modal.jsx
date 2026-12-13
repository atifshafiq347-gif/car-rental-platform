import { useEffect } from "react";
import { FiX } from "react-icons/fi";

export default function Modal({ isOpen, onClose, title, children, size = "max-w-lg" }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section role="dialog" aria-modal="true" aria-label={title || "Dialog"} className={`my-auto w-full ${size} rounded-2xl bg-white p-6 shadow-2xl`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          {title && <h2 className="text-lg font-bold text-slate-900">{title}</h2>}
          <button type="button" onClick={onClose} aria-label="Close dialog" className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><FiX size={20} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}
