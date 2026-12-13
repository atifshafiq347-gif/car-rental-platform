import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const getConversation = (bookingId, params = {}) =>
  data(api.get(`/chat/booking/${bookingId}`, { params }));
export const listChatConversations = () => data(api.get("/chat/conversations"));
export const sendChatMessage = (bookingId, body) =>
  data(api.post(`/chat/booking/${bookingId}/messages`, { body }));
export const markChatRead = (bookingId) => data(api.patch(`/chat/booking/${bookingId}/read`));
