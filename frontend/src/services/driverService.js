import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const registerDriver = (payload) => data(api.post("/drivers/register", payload));
export const getMyDriverProfile = () => data(api.get("/drivers/me"));
export const updateMyDriverProfile = (payload) => data(api.put("/drivers/me", payload));
export const uploadDriverDocument = (file, { type = "license", label = "" } = {}) => {
  const form = new FormData();
  form.append("document", file);
  form.append("type", type);
  form.append("label", label);
  return data(
    api.post("/drivers/me/documents", form, { headers: { "Content-Type": "multipart/form-data" } })
  );
};
export const deleteDriverDocument = (documentId) =>
  data(api.delete(`/drivers/me/documents/${documentId}`));
export const setDriverAvailability = (payload) =>
  data(api.patch("/drivers/me/availability", payload));
export const getDriverDashboard = () => data(api.get("/drivers/dashboard"));
export const getDriverAssignments = (params = {}) =>
  data(api.get("/drivers/assignments", { params }));
export const acceptDriverAssignment = (assignmentId) =>
  data(api.post(`/drivers/assignments/${assignmentId}/accept`));
export const rejectDriverAssignment = (assignmentId, reason = "") =>
  data(api.post(`/drivers/assignments/${assignmentId}/reject`, { reason }));
export const updateDriverTripStatus = (tripId, status) =>
  data(api.patch(`/drivers/trips/${tripId}/status`, { status }));
export const verifyDriverPickup = (tripId, code) =>
  data(api.post(`/drivers/trips/${tripId}/verify-pickup`, { code }));
export const getDriverTrips = (params = {}) => data(api.get("/drivers/trips", { params }));
export const getDriverEarnings = () => data(api.get("/drivers/earnings"));
export const getDriverReviews = (params = {}) => data(api.get("/drivers/reviews", { params }));
export const rateDriver = (payload) => data(api.post("/drivers/reviews", payload));
export const getBookingDriver = (bookingId) => data(api.get(`/drivers/booking/${bookingId}`));
