import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const getAvailableDrivers = (params = {}) =>
  data(api.get("/assignments/drivers/available", { params }));
export const createAssignment = (payload) => data(api.post("/assignments", payload));
export const cancelAssignment = (assignmentId) =>
  data(api.patch(`/assignments/${assignmentId}/cancel`));
export const getBookingAssignment = (bookingId) =>
  data(api.get(`/assignments/booking/${bookingId}`));
