import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const listSavedLocations = () => data(api.get("/saved-locations"));
export const createSavedLocation = (payload) => data(api.post("/saved-locations", payload));
export const deleteSavedLocation = (locationId) =>
  data(api.delete(`/saved-locations/${locationId}`));

export const listFavourites = () => data(api.get("/favourites"));
export const addFavourite = (carId) => data(api.post(`/favourites/${carId}`));
export const removeFavourite = (carId) => data(api.delete(`/favourites/${carId}`));

export const createEmergencyAlert = (payload) => data(api.post("/emergency", payload));
export const getMyEmergencyAlerts = () => data(api.get("/emergency/mine"));

export const getAgreement = (bookingId) => data(api.get(`/agreements/${bookingId}`));
export const acceptAgreement = (bookingId, payload) =>
  data(api.post(`/agreements/${bookingId}`, payload));
