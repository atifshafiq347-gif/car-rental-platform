import api from "./api";

const notificationService = {
  async getMyNotifications({ page = 1, limit = 20 } = {}) {
    const response = await api.get("/notifications", { params: { page, limit } });
    return response.data;
  },
  async markAsRead(id) {
    const response = await api.patch(`/notifications/${id}/read`);
    return response.data;
  },
  async markAllAsRead() {
    const response = await api.patch("/notifications/read-all");
    return response.data;
  },
};

export default notificationService;
