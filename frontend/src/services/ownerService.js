import api from "./api";

const ownerService = {
  async getDashboard() {
    const [carsResponse, bookingsResponse] = await Promise.all([
      api.get("/cars/my-cars"),
      api.get("/bookings/owner-bookings"),
    ]);
    return {
      cars: carsResponse.data?.cars ?? [],
      bookings: bookingsResponse.data?.bookings ?? bookingsResponse.data?.data ?? [],
    };
  },
  async getMyCars() {
    const response = await api.get("/cars/my-cars");
    return response.data?.cars ?? [];
  },
  async createCar(formData) {
    const response = await api.post("/cars", formData, { headers: { "Content-Type": undefined } });
    return response.data;
  },
  async updateCar(id, formData) {
    const response = await api.put(`/cars/${id}`, formData, { headers: { "Content-Type": undefined } });
    return response.data;
  },
  async deleteCar(id) {
    const response = await api.delete(`/cars/${id}`);
    return response.data;
  },
  async getBookings() {
    const response = await api.get("/bookings/owner-bookings");
    return response.data?.bookings ?? response.data?.data ?? [];
  },
  async updateBookingStatus(id, status) {
    const response = await api.put(`/bookings/${id}/status`, { status });
    return response.data;
  },
};

export default ownerService;
