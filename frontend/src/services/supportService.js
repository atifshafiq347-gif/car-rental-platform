import api from "./api";

const supportService = {
  async sendMessage(payload) {
    const { data } = await api.post("/support", payload);
    return data;
  },
  async getSettings() {
    const { data } = await api.get("/settings");
    return data;
  },
};

export default supportService;
