import api from "./api";

export const getPushConfig = () =>
  api.get("/notifications/push/config").then((response) => response.data);

export const subscribeToPush = (subscription) =>
  api.post("/notifications/push/subscribe", { subscription }).then((response) => response.data);

export const unsubscribeFromPush = (endpoint) =>
  api.delete("/notifications/push/subscribe", { data: { endpoint } }).then((response) => response.data);
