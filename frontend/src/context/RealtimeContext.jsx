/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "./AuthContext";
import { createRealtimeSocket, SOCKET_ERROR_MESSAGES } from "../services/realtime";

const RealtimeContext = createContext(null);

export function RealtimeProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!token || !user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const nextSocket = createRealtimeSocket(token);
    socketRef.current = nextSocket;
    setSocket(nextSocket);

    const handleConnect = () => {
      setConnected(true);
      setConnectionError(null);
    };
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = (error) => {
      setConnected(false);
      const message = SOCKET_ERROR_MESSAGES[error?.message] || "Live updates are temporarily unavailable.";
      setConnectionError(message);
    };
    const handleNotification = (notification) => {
      if (notification?.title) toast.info(notification.title);
      // Show an OS-level notification when the tab is in the background and
      // the user has granted permission. This is not a push service: it only
      // works while the app is open, which is documented honestly.
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted" &&
        document.visibilityState !== "visible" &&
        notification?.title
      ) {
        try {
          new Notification(notification.title, { body: notification.message || "", tag: notification._id });
        } catch {
          // Some browsers only allow notifications through a service worker.
        }
      }
    };
    const handleChatNotify = (payload) => {
      if (payload?.senderName) toast.info(`New message from ${payload.senderName}`);
    };

    nextSocket.on("connect", handleConnect);
    nextSocket.on("disconnect", handleDisconnect);
    nextSocket.on("connect_error", handleConnectError);
    nextSocket.on("notification:new", handleNotification);
    nextSocket.on("chat:notify", handleChatNotify);

    return () => {
      nextSocket.off("connect", handleConnect);
      nextSocket.off("disconnect", handleDisconnect);
      nextSocket.off("connect_error", handleConnectError);
      nextSocket.off("notification:new", handleNotification);
      nextSocket.off("chat:notify", handleChatNotify);
      nextSocket.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
    };
  }, [token, user]);

  const emitWithAck = useCallback((event, payload, timeout = 8000) => {
    const activeSocket = socketRef.current;
    if (!activeSocket?.connected) return Promise.reject(new Error("Live connection is offline."));
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("The server did not respond.")), timeout);
      activeSocket.emit(event, payload, (response) => {
        window.clearTimeout(timer);
        if (response?.ok === false) {
          const error = new Error(response.error || "Request failed.");
          error.code = response.error;
          reject(error);
        } else {
          resolve(response);
        }
      });
    });
  }, []);

  const value = useMemo(
    () => ({ socket, connected, connectionError, emitWithAck }),
    [socket, connected, connectionError, emitWithAck]
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error("useRealtime must be used inside a RealtimeProvider.");
  return context;
}

/** Subscribes to a socket event for the lifetime of the component. */
export function useRealtimeEvent(event, handler, enabled = true) {
  const { socket } = useRealtime();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!socket || !enabled) return undefined;
    const listener = (...args) => handlerRef.current?.(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event, enabled]);
}
