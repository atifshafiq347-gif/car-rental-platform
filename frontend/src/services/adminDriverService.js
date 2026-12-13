import api from "./api";

const data = (promise) => promise.then((response) => response.data);

export const listDrivers = (params = {}) => data(api.get("/admin/drivers", { params }));
export const getDriverDetails = (driverId) => data(api.get(`/admin/drivers/${driverId}`));
export const approveDriver = (driverId) =>
  data(api.patch(`/admin/drivers/${driverId}/approve`));
export const rejectDriver = (driverId, reason = "") =>
  data(api.patch(`/admin/drivers/${driverId}/reject`, { reason }));
export const suspendDriver = (driverId) =>
  data(api.patch(`/admin/drivers/${driverId}/suspend`));
export const reactivateDriver = (driverId) =>
  data(api.patch(`/admin/drivers/${driverId}/reactivate`));
export const getDriverAnalytics = () => data(api.get("/admin/drivers/analytics"));
export const getDriverPerformance = () => data(api.get("/admin/drivers/performance"));
export const getAdminDriverBookings = (params = {}) =>
  data(api.get("/admin/driver-bookings", { params }));
export const getLiveTrips = (params = {}) => data(api.get("/admin/live-trips", { params }));
export const getEmergencyAlerts = (params = {}) =>
  data(api.get("/emergency", { params }));
export const updateEmergencyAlert = (alertId, payload) =>
  data(api.patch(`/emergency/${alertId}`, payload));
export const getSupportTickets = () => data(api.get("/support"));
export const updateSupportTicket = (ticketId, status) =>
  data(api.patch(`/support/${ticketId}`, { status }));
