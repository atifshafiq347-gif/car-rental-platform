import { io } from "socket.io-client";
import { SOCKET_URL } from "../lib/runtime";

/**
 * One authenticated Socket.IO connection per browser tab. Reconnection is
 * handled by Socket.IO; components re-join their booking rooms on reconnect.
 */
export function createRealtimeSocket(token) {
  return io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 8000,
    randomizationFactor: 0.4,
    timeout: 15000,
    autoConnect: true,
  });
}

export const SOCKET_ERROR_MESSAGES = {
  AUTH_REQUIRED: "Sign in to use live updates.",
  INVALID_TOKEN: "Your session is invalid. Please sign in again.",
  TOKEN_EXPIRED: "Your session expired. Please sign in again.",
  ACCOUNT_BLOCKED: "This account is blocked.",
  ACCOUNT_NOT_FOUND: "This account no longer exists.",
  SERVER_MISCONFIGURED: "Live updates are not configured on the server.",
};
