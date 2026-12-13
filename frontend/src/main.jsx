import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// The PWA service worker is production-only: it would otherwise cache
// development modules and hide Vite hot updates. It also requires HTTPS or
// localhost, which LAN_SETUP.md covers.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is optional; the app keeps working without it.
    });
  });
}
