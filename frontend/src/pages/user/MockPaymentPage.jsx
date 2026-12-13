import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import bookingService from "../../services/bookingService";
import Button from "../../components/common/Button";
import { useI18n } from "../../context/I18nContext";

export default function MockPaymentPage() {
  const { t } = useI18n();
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const enabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCK_PAYMENTS === "true";

  const confirmMockPayment = async () => {
    setProcessing(true);
    try {
      const result = await bookingService.mockConfirmPayment(bookingId);
      toast.success(result.message || "Development mock payment recorded.");
      navigate("/my-bookings", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || "Mock payment failed. Check backend development configuration.");
    } finally {
      setProcessing(false);
    }
  };

  return <main className="mx-auto min-h-[70vh] max-w-2xl px-4 py-12">
    <p className="text-sm font-bold uppercase tracking-widest text-amber-700">Development only</p>
    <h1 className="mt-2 text-3xl font-extrabold">{t("page.payment.mock")}</h1>
    <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <p>This simulator does not charge money and must never be used in production. If enabled, it records a development-only payment and marks your booking as paid/confirmed.</p>
      {enabled ? <Button className="mt-5" loading={processing} disabled={processing} onClick={confirmMockPayment}>Confirm mock payment</Button> : <p className="mt-4 font-semibold">Mock payments are not enabled. In development, set VITE_ENABLE_MOCK_PAYMENTS=true in frontend/.env and MOCK_PAYMENTS_ENABLED=true in backend/.env, then restart both servers.</p>}
    </div>
    <Link className="mt-5 inline-block underline" to="/my-bookings">Back to my bookings</Link>
  </main>;
}
