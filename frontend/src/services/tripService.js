import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const getActiveTrip = () => data(api.get("/trips/active"));
export const getTripByBooking = (bookingId) => data(api.get(`/trips/booking/${bookingId}`));
export const getTripLocation = (tripId) => data(api.get(`/trips/${tripId}/location`));
export const postTripLocation = (tripId, payload) =>
  data(api.post(`/trips/${tripId}/location`, payload));
export const cancelTrip = (tripId, reason = "") =>
  data(api.post(`/trips/${tripId}/cancel`, { reason }));
export const getTripDriver = (tripId) => data(api.get(`/trips/${tripId}/driver`));
