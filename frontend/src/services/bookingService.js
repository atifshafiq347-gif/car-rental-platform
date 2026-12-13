import api from "./api";

const bookingService = {
  async createBooking(payload) {
    const response = await api.post("/bookings", payload);
    return response.data;
  },

  async estimateBooking(payload) {
    const response = await api.post("/bookings/estimate", payload);
    return response.data;
  },

  async getMyBookings() {
    const response = await api.get("/bookings/my-bookings");
    return response.data;
  },

  async cancelBooking(id) {
    const response = await api.put(`/bookings/${id}/status`, { status: "cancelled" });
    return response.data;
  },

  async getPaymentConfig() {
    const response = await api.get("/payments/config");
    return response.data;
  },

  async getPaymentHistory() {
    const response = await api.get("/payments/history");
    return response.data;
  },

  async processCardPayment(bookingId, card, idempotencyKey) {
    const response = await api.post("/payments/process-card", {
      bookingId,
      card,
      idempotencyKey,
    });
    return response.data;
  },

  // Mobile wallets (JazzCash/Easypaisa, sandbox) and cash on pickup.
  async processAlternatePayment(bookingId, method, wallet) {
    const response = await api.post("/payments/process-method", {
      bookingId,
      method,
      wallet,
    });
    return response.data;
  },

  async createPaymentIntent(bookingId) {
    const response = await api.post("/payments/create-intent", { bookingId });
    return response.data;
  },

  async mockConfirmPayment(bookingId) {
    const response = await api.post("/payments/mock-confirm", { bookingId });
    return response.data;
  },

  async confirmPayment(bookingId, stripePaymentId) {
    const response = await api.post("/payments/confirm", { bookingId, stripePaymentId });
    return response.data;
  },
};

export default bookingService;
