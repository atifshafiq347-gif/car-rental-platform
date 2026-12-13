import api from "./api";

const reviewService = {
  async getCarReviews(carId, { page = 1, limit = 10 } = {}) {
    const response = await api.get(`/reviews/${carId}`, { params: { page, limit } });
    return response.data;
  },
  async createReview(payload) {
    const response = await api.post("/reviews", payload);
    return response.data;
  },
  async deleteReview(id) {
    const response = await api.delete(`/reviews/${id}`);
    return response.data;
  },
};

export default reviewService;
