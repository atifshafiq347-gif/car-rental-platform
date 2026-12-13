/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["Sora", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: {
          950: "#04070f",
          900: "#070b16",
          800: "#0c1220",
          700: "#141d2f",
        },
        electric: {
          300: "#8cc8ff",
          400: "#5aa9ff",
          500: "#2f8dff",
          600: "#1266e3",
          700: "#0b4bb8",
        },
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) rotate(-1deg)" },
          "50%": { transform: "translate3d(0, -14px, 24px) rotate(1deg)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translate3d(0, 0, 0)" },
          "50%": { transform: "translate3d(0, -22px, 0)" },
        },
        glow: {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.08)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translate3d(0, 24px, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        orbit: {
          "0%": { transform: "rotateX(68deg) rotateZ(0deg)" },
          "100%": { transform: "rotateX(68deg) rotateZ(360deg)" },
        },
        "orbit-reverse": {
          "0%": { transform: "rotateX(72deg) rotateZ(360deg)" },
          "100%": { transform: "rotateX(72deg) rotateZ(0deg)" },
        },
        "spin-y": {
          "0%": { transform: "rotateY(0deg)" },
          "100%": { transform: "rotateY(360deg)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.9)", opacity: "0.65" },
          "80%, 100%": { transform: "scale(1.45)", opacity: "0" },
        },
        sheen: {
          "0%": { transform: "translateX(-120%) skewX(-18deg)" },
          "60%, 100%": { transform: "translateX(220%) skewX(-18deg)" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "card-rise": {
          "0%": { opacity: "0", transform: "translate3d(0, 34px, -80px) rotateX(-12deg)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0) rotateX(0)" },
        },
        "scan-line": {
          "0%": { transform: "translateY(-120%)" },
          "100%": { transform: "translateY(320%)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.82)" },
          "70%": { transform: "scale(1.04)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        float: "float 7s ease-in-out infinite",
        "float-slow": "float-slow 10s ease-in-out infinite",
        glow: "glow 6s ease-in-out infinite",
        "fade-up": "fade-up 0.75s cubic-bezier(0.22,1,0.36,1) both",
        shimmer: "shimmer 2.5s linear infinite",
        orbit: "orbit 18s linear infinite",
        "orbit-reverse": "orbit-reverse 26s linear infinite",
        "spin-y": "spin-y 22s linear infinite",
        "pulse-ring": "pulse-ring 2.8s ease-out infinite",
        sheen: "sheen 5.5s ease-in-out infinite",
        marquee: "marquee 28s linear infinite",
        "card-rise": "card-rise 0.9s cubic-bezier(0.22,1,0.36,1) both",
        "scan-line": "scan-line 4.5s linear infinite",
        "pop-in": "pop-in 0.45s cubic-bezier(0.22,1,0.36,1) both",
      },
      boxShadow: {
        "3d": "0 30px 60px -20px rgba(2, 6, 23, 0.5), 0 18px 25px -22px rgba(2, 6, 23, 0.6)",
        "3d-sm": "0 18px 35px -18px rgba(2, 6, 23, 0.38)",
        "3d-lg": "0 50px 100px -30px rgba(2, 6, 23, 0.65), 0 30px 45px -35px rgba(15, 23, 42, 0.55)",
        "inner-glow": "inset 0 1px 0 0 rgba(255,255,255,0.55), inset 0 -18px 30px -22px rgba(2,6,23,0.45)",
        glow: "0 0 60px rgba(59, 130, 246, 0.35)",
        "glow-lg": "0 0 120px rgba(37, 99, 235, 0.45)",
        "glow-cyan": "0 0 80px rgba(34, 211, 238, 0.35)",
        "glow-emerald": "0 0 70px rgba(16, 185, 129, 0.35)",
      },
      backgroundImage: {
        "grid-slate": "linear-gradient(rgba(148,163,184,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.12) 1px, transparent 1px)",
        "radial-fade": "radial-gradient(circle at center, rgba(59,130,246,.22), transparent 65%)",
        "holographic": "linear-gradient(115deg, #7dd3fc 0%, #818cf8 25%, #f0abfc 50%, #fda4af 70%, #fde68a 100%)",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      letterSpacing: {
        tightest: "-0.045em",
      },
    },
  },
  plugins: [],
};
