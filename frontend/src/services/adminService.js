import api from "./api";

const adminService = {
  async getDashboard() { const { data } = await api.get("/admin/dashboard"); return data; },
  async getRevenueChart() { const { data } = await api.get("/admin/revenue-chart"); return data; },
  async getUsers(params = {}) { const { data } = await api.get("/admin/users", { params }); return data; },
  async setUserBlocked(id, blocked) { const { data } = await api.patch(`/admin/users/${id}/${blocked ? "block" : "unblock"}`); return data; },
  async bulkBlockUsers(userIds, blocked = true) { const { data } = await api.patch("/admin/users/block", { userIds, blocked }); return data; },
  async getOwners(params = {}) { const { data } = await api.get("/admin/owners", { params }); return data; },
  async decideOwner(id, approved) { const { data } = await api.patch(`/admin/owners/${id}/${approved ? "approve" : "reject"}`); return data; },
  async getCars(params = {}) { const { data } = await api.get("/admin/cars", { params }); return data; },
  async decideCar(id, approved) { const { data } = await api.put(`/cars/${id}/${approved ? "approve" : "reject"}`); return data; },
  async createCar(payload) { const { data } = await api.post("/admin/cars", payload); return data; },
  async updateCar(id, payload) { const { data } = await api.put(`/admin/cars/${id}`, payload); return data; },
  async deleteCar(id) { const { data } = await api.delete(`/cars/${id}`); return data; },
  async getBookings(params = {}) { const { data } = await api.get("/admin/bookings", { params }); return data; },
  async setBookingStatus(id, status) { const { data } = await api.patch(`/admin/bookings/${id}/status`, { status }); return data; },
  async refundBooking(id) { const { data } = await api.post(`/admin/bookings/${id}/refund`); return data; },
  async getReviews(params = {}) { const { data } = await api.get("/admin/reviews", { params }); return data; },
  async approveReview(id) { const { data } = await api.patch(`/admin/reviews/${id}/approve`); return data; },
  async deleteReview(id) { const { data } = await api.delete(`/admin/reviews/${id}`); return data; },
  async getSettings() { const { data } = await api.get("/admin/settings"); return data; },
  async updateSettings(payload) { const { data } = await api.put("/admin/settings", payload); return data; },
  async getReport(params = {}) { const { data } = await api.get("/admin/reports", { params }); return data; },
  async getServerStatus() { const { data } = await api.get("/admin/server-status"); return data; },
};
export default adminService;
