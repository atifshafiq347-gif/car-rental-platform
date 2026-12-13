import { useCallback, useEffect, useRef, useState } from "react";
import { FiCheck, FiCheckCircle, FiClock, FiSend, FiWifiOff } from "react-icons/fi";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { useRealtime } from "../../context/RealtimeContext";
import { getConversation, sendChatMessage } from "../../services/chatService";
import { QUICK_REPLY_KEYS } from "../../i18n/messages";

const timeLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const dayLabel = (value, todayLabel = "Today") => {
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? todayLabel
    : date.toLocaleDateString([], { day: "2-digit", month: "short" });
};

function MessageTicks({ message, own }) {
  if (!own) return null;
  if (message.failed) return <span className="text-[10px] font-bold text-rose-500">Failed</span>;
  if (message.pending) return <FiClock size={11} className="text-slate-400" aria-label="Sending" />;
  if (message.readAt) return <FiCheckCircle size={12} className="text-sky-500" aria-label="Read" />;
  if (message.deliveredAt) return <FiCheck size={12} className="text-slate-400" aria-label="Delivered" />;
  return <FiCheck size={12} className="text-slate-300" aria-label="Sent" />;
}

export default function ChatPanel({ bookingId, peerLabel = "Driver", className = "" }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { socket, connected, emitWithAck } = useRealtime();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [viewerRole, setViewerRole] = useState("customer");
  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const peerTypingTimeoutRef = useRef(null);
  const lastTypingRef = useRef(0);
  const userId = String(user?._id || "");

  const load = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setError("");
    try {
      const data = await getConversation(bookingId);
      setMessages(data.messages || []);
      setViewerRole(data.conversation?.viewerRole || "customer");
      setPeerOnline(Boolean(data.conversation?.peer?.online));
    } catch (err) {
      setError(err?.response?.data?.message || "Chat is not available for this booking yet.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  // Join the private booking room only after the server authorizes this user.
  useEffect(() => {
    if (!socket || !connected || !bookingId) return undefined;
    let cancelled = false;
    emitWithAck("booking:join", { bookingId })
      .then((ack) => {
        if (cancelled || !ack?.ok) return;
        setViewerRole(ack.viewerRole);
        const presence = ack.presence || {};
        setPeerOnline(
          ack.viewerRole === "customer" ? Boolean(presence.driver) : Boolean(presence.customer)
        );
        socket.emit("chat:read", { bookingId });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      socket.emit("booking:leave", { bookingId });
    };
  }, [socket, connected, bookingId, emitWithAck]);

  useEffect(() => {
    if (!socket) return undefined;
    const sameBooking = (payload) => String(payload?.bookingId) === String(bookingId);

    const onMessage = (message) => {
      if (!sameBooking(message)) return;
      setMessages((previous) => {
        if (previous.some((item) => item._id === message._id)) return previous;
        const withoutOptimistic = message.clientId
          ? previous.filter((item) => item.clientId !== message.clientId)
          : previous;
        return [...withoutOptimistic, message];
      });
      setPeerTyping(false);
      if (String(message.sender) !== userId) socket.emit("chat:read", { bookingId });
    };
    const onTyping = (payload) => {
      if (!sameBooking(payload) || String(payload.userId) === userId) return;
      setPeerTyping(Boolean(payload.typing));
      window.clearTimeout(peerTypingTimeoutRef.current);
      if (payload.typing) {
        peerTypingTimeoutRef.current = window.setTimeout(() => setPeerTyping(false), 4000);
      }
    };
    const onRead = (payload) => {
      if (!sameBooking(payload) || String(payload.reader) === userId) return;
      setMessages((previous) =>
        previous.map((message) =>
          String(message.sender) === userId && !message.readAt
            ? { ...message, readAt: payload.readAt }
            : message
        )
      );
    };
    const onPresence = (payload) => {
      if (!sameBooking(payload) || String(payload.userId) === userId) return;
      setPeerOnline(Boolean(payload.online));
    };

    socket.on("chat:message", onMessage);
    socket.on("chat:typing", onTyping);
    socket.on("chat:read", onRead);
    socket.on("chat:presence", onPresence);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
      socket.off("chat:read", onRead);
      socket.off("chat:presence", onPresence);
      window.clearTimeout(peerTypingTimeoutRef.current);
    };
  }, [socket, bookingId, userId]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, peerTyping]);

  useEffect(
    () => () => {
      window.clearTimeout(typingTimeoutRef.current);
    },
    []
  );

  const handleTyping = (value) => {
    setText(value);
    if (!socket || !connected) return;
    const now = Date.now();
    if (now - lastTypingRef.current > 1500) {
      lastTypingRef.current = now;
      socket.emit("chat:typing", { bookingId, typing: true });
    }
    window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      socket.emit("chat:typing", { bookingId, typing: false });
    }, 2500);
  };

  const send = async (quickReply) => {
    const body = String(quickReply ?? text).trim();
    if (!body || sending || !bookingId) return;
    setSending(true);
    // eslint-disable-next-line react-hooks/purity -- runs in an event handler, not during render
    const clientId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic = {
      _id: clientId,
      clientId,
      sender: userId,
      senderRole: viewerRole,
      body,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setMessages((previous) => [...previous, optimistic]);
    setText("");
    socket?.emit("chat:typing", { bookingId, typing: false });
    try {
      if (connected && socket) {
        await emitWithAck("chat:send", { bookingId, body, clientId });
      } else {
        await sendChatMessage(bookingId, body);
        setMessages((previous) =>
          previous.map((message) =>
            message._id === clientId
              ? { ...message, pending: false, deliveredAt: new Date().toISOString() }
              : message
          )
        );
      }
    } catch (err) {
      setMessages((previous) =>
        previous.map((message) =>
          message._id === clientId ? { ...message, pending: false, failed: true } : message
        )
      );
      toast.error(err?.message || "The message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  if (!bookingId) {
    return (
      <div className={`rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400 ${className}`}>
        {t("chat.unavailable")}
      </div>
    );
  }

  return (
    <section
      aria-label={`Chat with ${peerLabel}`}
      className={`flex h-[26rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <header className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${peerOnline ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}`}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{peerLabel}</p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {peerTyping ? t("chat.typing") : peerOnline ? t("chat.online") : t("chat.offline")}
          </p>
        </div>
        {!connected && (
          <span
            title="Live connection offline. Messages are sent over HTTP instead."
            className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <FiWifiOff size={11} /> {t("chat.reconnecting")}
          </span>
        )}
      </header>

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-live="polite">
        {loading && (
          <div className="space-y-2">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-9 w-2/3 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        )}
        {!loading && error && messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">{error}</p>
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t("chat.retry")}
            </button>
          </div>
        )}
        {!loading && !error && messages.length === 0 && (
          <p className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
            {t("chat.empty")}
          </p>
        )}
        {messages.map((message, index) => {
          const own = String(message.sender) === userId;
          const previous = messages[index - 1];
          const showDay =
            !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
          return (
            <div key={message._id}>
              {showDay && (
                <p className="my-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {dayLabel(message.createdAt, t("chat.today"))}
                </p>
              )}
              <div className={`flex ${own ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-5 shadow-sm ${
                    own
                      ? "rounded-br-md bg-gradient-to-br from-blue-600 to-indigo-700 text-white"
                      : "rounded-bl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                  <span className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${own ? "text-blue-100" : "text-slate-400"}`}>
                    {timeLabel(message.createdAt)}
                    <MessageTicks message={message} own={own} />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {peerTyping && (
          <div className="flex justify-start" aria-label={`${peerLabel} is typing`}>
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 dark:bg-slate-800">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_REPLY_KEYS.map((key) => {
            const reply = t(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => send(reply)}
                disabled={sending}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {reply}
              </button>
            );
          })}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
          className="flex items-end gap-2"
        >
          <label className="sr-only" htmlFor={`chat-input-${bookingId}`}>
            {t("chat.placeholder")}
          </label>
          <textarea
            id={`chat-input-${bookingId}`}
            rows={1}
            value={text}
            maxLength={1000}
            onChange={(event) => handleTyping(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            placeholder={t("chat.placeholder")}
            className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label={t("chat.send")}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-md transition hover:brightness-110 disabled:opacity-40"
          >
            <FiSend size={16} />
          </button>
        </form>
        <p className="mt-1 text-right text-[10px] text-slate-400">{text.length}/1000</p>
      </div>
    </section>
  );
}
