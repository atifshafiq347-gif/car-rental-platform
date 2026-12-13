import { getPushConfig, subscribeToPush, unsubscribeFromPush } from "../services/pushService";

const urlBase64ToUint8Array = (base64String) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
};

const getRegistration = async () => {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) || null;
};

export async function getPushStatus() {
  const supported =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let configured;
  let subscribed = false;
  try {
    const config = await getPushConfig();
    configured = Boolean(config.enabled && config.publicKey);
  } catch {
    configured = false;
  }
  if (supported) {
    const registration = await getRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    subscribed = Boolean(subscription);
  }
  return {
    supported,
    configured,
    subscribed,
    permission: supported ? Notification.permission : "unsupported",
  };
}

export async function enablePushNotifications() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push notifications are not supported in this browser.");
  }
  const config = await getPushConfig();
  if (!config.enabled || !config.publicKey) {
    throw new Error("Push notifications are not configured on the server.");
  }
  const registration = await getRegistration();
  if (!registration) {
    throw new Error(
      "Push requires the production build over HTTPS (the service worker is not active on the dev server)."
    );
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted.");

  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    }));
  await subscribeToPush(subscription.toJSON());
  return subscription;
}

export async function disablePushNotifications() {
  const registration = await getRegistration();
  const subscription = registration ? await registration.pushManager.getSubscription() : null;
  if (!subscription) return;
  await unsubscribeFromPush(subscription.endpoint);
  await subscription.unsubscribe();
}
