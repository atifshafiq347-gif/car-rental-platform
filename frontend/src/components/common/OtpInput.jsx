import { useEffect, useRef } from "react";

/**
 * Six-box one-time-code input with paste, arrow-key and backspace support.
 * Keeps a single string value so the parent can submit it directly.
 */
export default function OtpInput({
  value = "",
  onChange,
  length = 6,
  disabled = false,
  autoFocus = false,
  error = false,
  label = "Verification code",
}) {
  const inputRefs = useRef([]);
  const digits = Array.from({ length }, (_, index) => value[index] || "");

  useEffect(() => {
    if (autoFocus) inputRefs.current[0]?.focus();
  }, [autoFocus]);

  const emit = (nextDigits) => onChange(nextDigits.join(""));

  const setDigit = (index, digit) => {
    const next = [...digits];
    next[index] = digit;
    emit(next);
    if (digit && index < length - 1) inputRefs.current[index + 1]?.focus();
  };

  const handleChange = (index, event) => {
    const raw = event.target.value.replace(/\D/g, "");
    if (!raw) {
      setDigit(index, "");
      return;
    }
    // Typing or pasting several digits into one box spreads them across boxes.
    if (raw.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < raw.length && index + offset < length; offset += 1) {
        next[index + offset] = raw[offset];
      }
      emit(next);
      inputRefs.current[Math.min(index + raw.length, length - 1)]?.focus();
      return;
    }
    setDigit(index, raw);
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) {
        setDigit(index, "");
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        emit(next);
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }
    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    const next = Array.from({ length }, (_, index) => pasted[index] || "");
    emit(next);
    inputRefs.current[Math.min(pasted.length, length - 1)]?.focus();
  };

  return (
    <div className="space-y-2">
      <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
      <div
        className="flex items-center justify-between gap-1.5 sm:gap-2"
        role="group"
        aria-label={`${length}-digit verification code`}
      >
        {digits.map((digit, index) => (
          <input
            // Fixed-length list, order never changes.
            key={index}
            ref={(node) => {
              inputRefs.current[index] = node;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={length}
            value={digit}
            onChange={(event) => handleChange(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            onFocus={(event) => event.target.select()}
            disabled={disabled}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={Boolean(error)}
            className={`h-14 min-w-0 flex-1 rounded-xl border-2 bg-white text-center text-2xl font-black tracking-tight text-slate-950 shadow-sm outline-none transition focus:scale-[1.03] focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:opacity-60 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-900/40 ${
              error
                ? "border-red-400 dark:border-red-500"
                : digit
                  ? "border-blue-300 bg-blue-50/60 dark:border-blue-500/60 dark:bg-blue-500/10"
                  : "border-slate-200 dark:border-slate-700"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
