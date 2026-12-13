import { useCallback, useEffect, useState } from "react";
import { FiInbox, FiMessageSquare } from "react-icons/fi";
import { EmptyState, PageHeader, Surface } from "../../components/panel/PanelPrimitives";
import ChatPanel from "../../components/chat/ChatPanel";
import { listChatConversations } from "../../services/chatService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

export default function DriverMessages() {
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await listChatConversations();
      const items = data.conversations || [];
      setConversations(items);
      setSelected((current) => current || items[0]?.booking?._id || null);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtimeEvent("chat:notify", load);

  const active = conversations.find((item) => String(item.booking?._id) === String(selected));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Communication"
        title="Messages"
        description="Private conversations with customers on your rides. Only you and the customer can read them."
      />
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Surface className="overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Conversations</p>
          </div>
          {loading ? (
            <div className="space-y-2 p-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-3">
              <EmptyState
                icon={FiInbox}
                title="No conversations yet"
                description="A chat is created when you accept a ride assignment."
              />
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800 lg:max-h-[34rem]">
              {conversations.map((conversation) => {
                const isActive = String(conversation.booking?._id) === String(selected);
                return (
                  <li key={conversation._id}>
                    <button
                      type="button"
                      onClick={() => setSelected(conversation.booking?._id)}
                      className={`flex w-full items-start gap-2 px-3 py-3 text-left transition ${
                        isActive ? "bg-indigo-50 dark:bg-indigo-500/10" : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 text-white">
                        <FiMessageSquare size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {conversation.peer?.name || "Customer"}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {conversation.lastMessagePreview || "No messages yet"}
                        </span>
                      </span>
                      {conversation.unread > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                          {conversation.unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>

        {selected ? (
          <ChatPanel bookingId={selected} peerLabel={`Customer · ${active?.peer?.name || ""}`} className="h-[34rem]" />
        ) : (
          <EmptyState icon={FiMessageSquare} title="Select a conversation" description="Chat history for your rides appears here." />
        )}
      </div>
    </div>
  );
}
