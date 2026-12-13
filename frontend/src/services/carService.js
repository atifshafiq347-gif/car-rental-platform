import api from "./api";

const carService = {
  async getCars(filters = {}) {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== "" && value !== undefined && value !== null),
    );
    const response = await api.get("/cars", { params });
    return response.data;
  },
  async getCarById(id) {
    const response = await api.get(`/cars/${id}`);
    return response.data;
  },
};

export default carService;
