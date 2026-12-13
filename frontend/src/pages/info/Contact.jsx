import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  FiChevronDown,
  FiClock,
  FiHeadphones,
  FiMail,
  FiMapPin,
  FiMessageCircle,
  FiPhone,
  FiSend,
  FiShield,
  FiX,
} from "react-icons/fi";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Reveal from "../../components/three/Reveal";
import supportService from "../../services/supportService";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";

const faqs = [
  {
    question: "How do I book a car?",
    answer:
      "Search by city or date, open a car, choose your pickup and drop-off locations, then continue to payment. Your booking is confirmed as soon as the payment is approved.",
  },
  {
    question: "Can I cancel a booking?",
    answer:
      "Yes. Pending and confirmed bookings can be cancelled from My Bookings or from the receipt page. Free cancellation applies before the owner approves your trip.",
  },
  {
    question: "Which payment methods do you accept?",
    answer:
      "Debit and credit cards, mobile wallets (JazzCash and Easypaisa in sandbox mode) and cash on pickup.",
  },
  {
    question: "Do I need a driving licence?",
    answer:
      "Yes. For self-drive rentals the driver must present a valid driving licence at pickup. Choose “with driver” on the booking form if you prefer a chauffeur.",
  },
  {
    question: "How do promo codes work?",
    answer:
      "Enter a promo code on the booking details page and press Apply code. The discount is recalculated on the server when your booking is created.",
  },
];

const initialForm = { name: "", email: "", subject: "", message: "" };

export default function Contact() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(() => ({
    ...initialForm,
    name: user?.name || "",
    email: user?.email || "",
  }));
  const [sending, setSending] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([
    {
      from: "agent",
      text: "Hi! You're connected to DriveEasy support. Describe your question and an agent will reply here.",
      at: new Date(),
    },
  ]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    supportService
      .getSettings()
      .then((data) => setSettings(data.settings || null))
      .catch(() => setSettings(null));
  }, []);

  useEffect(() => {
    if (chatOpen) chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatOpen]);

  const contact = useMemo(
    () => ({
      email: settings?.supportEmail || "support@driveeasy.local",
      phone: settings?.supportPhone || "+92 300 0000000",
      address: settings?.supportAddress || "Lahore, Pakistan",
    }),
    [settings]
  );

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const data = await supportService.sendMessage(form);
      toast.success(data.message || "Message sent. Our team will reply by email.");
      setForm((current) => ({ ...initialForm, name: current.name, email: current.email }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send your message.");
    } finally {
      setSending(false);
    }
  };

  const sendChat = async (event) => {
    event.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatMessages((current) => [...current, { from: "user", text, at: new Date() }]);
    setChatInput("");
    try {
      await supportService.sendMessage({
        name: user?.name || "Live chat visitor",
        email: user?.email || contact.email,
        subject: "Live chat",
        message: text,
      });
      setChatMessages((current) => [
        ...current,
        {
          from: "agent",
          text: "Thanks — your message has reached our support queue. An agent will continue with you shortly. You can also email us and we will reply within one business day.",
          at: new Date(),
        },
      ]);
    } catch {
      setChatMessages((current) => [
        ...current,
        {
          from: "agent",
          text: "We couldn't reach the support queue just now. Please use the message form or email us directly.",
          at: new Date(),
        },
      ]);
    }
  };

  return (
    <main className="relative min-h-[75vh] overflow-hidden">
      <section className="relative isolate overflow-hidden bg-[#04070f] pb-24 pt-14 text-white">
        <div className="hero-grid absolute inset-0 opacity-70" />
        <div className="orb -left-20 top-0 h-72 w-72 bg-blue-600" />
        <div className="orb right-0 top-10 h-80 w-80 bg-violet-600" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.24em] text-blue-200 backdrop-blur">
            <FiHeadphones size={12} /> {t("info.contact.eyebrow")}
          </p>
          <h1 className="mt-4 font-display text-4xl font-black tracking-tightest sm:text-6xl">
            {t("info.contact.titleStart")} <span className="holo-text">{t("info.contact.titleHighlight")}</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
            {t("info.contact.description")}
          </p>
        </div>
      </section>

      <div className="relative mx-auto -mt-16 max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[.85fr_1.15fr]">
          <Reveal>
            <section className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-xl font-black text-slate-950 dark:text-white">{t("info.contact.infoTitle")}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {t("info.contact.hours")}
              </p>

              <div className="mt-5 space-y-3">
                <a
                  href={`tel:${contact.phone.replace(/\s/g, "")}`}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-300 dark:border-slate-700"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                    <FiPhone size={16} />
                  </span>
                  <span>
                    <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400">Phone</span>
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">{contact.phone}</span>
                  </span>
                </a>
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-300 dark:border-slate-700"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                    <FiMail size={16} />
                  </span>
                  <span>
                    <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400">Email</span>
                    <span className="block break-all text-sm font-bold text-slate-900 dark:text-white">{contact.email}</span>
                  </span>
                </a>
                <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <FiMapPin size={16} />
                  </span>
                  <span>
                    <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400">Address</span>
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">{contact.address}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="btn-3d mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 px-5 py-3 text-sm font-black text-white"
              >
                <FiMessageCircle /> Start live chat
              </button>

              <div className="mt-5 grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                  <FiClock className="text-blue-500" /> Avg. reply 2h
                </p>
                <p className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                  <FiShield className="text-emerald-500" /> Secure support
                </p>
              </div>
            </section>
          </Reveal>

          <Reveal delay={90}>
            <section className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-xl font-black text-slate-950 dark:text-white">Send us a message</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Fill in the form and our support team will reply by email within one business day.
              </p>
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Your name" name="name" value={form.name} onChange={update} required />
                  <Input label="Email address" name="email" type="email" value={form.email} onChange={update} required />
                </div>
                <Input label="Subject (optional)" name="subject" value={form.subject} onChange={update} placeholder="Booking, payment, listing…" />
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Message</span>
                  <textarea
                    name="message"
                    value={form.message}
                    onChange={update}
                    rows={5}
                    required
                    minLength={10}
                    placeholder="Tell us what you need help with…"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900/40"
                  />
                </label>
                <Button type="submit" loading={sending} className="w-full rounded-xl py-3">
                  <FiSend /> Submit message
                </Button>
              </form>
            </section>
          </Reveal>
        </div>

        <Reveal className="mt-8">
          <section className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-xl font-black text-slate-950 dark:text-white">Frequently asked questions</h2>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {faqs.map((faq, index) => {
                const open = openFaq === index;
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? -1 : index)}
                      className="flex w-full items-center justify-between gap-4 py-3.5 text-left"
                      aria-expanded={open}
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{faq.question}</span>
                      <FiChevronDown className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open && (
                      <p className="pb-4 text-sm leading-6 text-slate-600 dark:text-slate-400">{faq.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </Reveal>
      </div>

      {chatOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-end bg-slate-950/40 p-4 backdrop-blur-sm sm:items-center sm:p-6">
          <div className="flex h-[520px] w-full max-w-sm flex-col overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15">
                  <FiHeadphones size={15} />
                </span>
                <div>
                  <p className="text-sm font-black">DriveEasy live chat</p>
                  <p className="text-[10px] text-blue-100">Support · typically replies in 2h</p>
                </div>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Close live chat" className="rounded-full p-1.5 hover:bg-white/15">
                <FiX />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chatMessages.map((message, index) => (
                <div key={index} className={`flex ${message.from === "user" ? "justify-end" : "justify-start"}`}>
                  <p
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[12px] leading-5 ${
                      message.from === "user"
                        ? "bg-blue-700 text-white"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {message.text}
                  </p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={sendChat} className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-700">
              <input
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Type your message…"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <Button type="submit" className="h-10 rounded-xl px-3.5" aria-label="Send chat message">
                <FiSend />
              </Button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
