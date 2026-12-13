import * as webPushModule from "web-push";
import PushSubscription from "../models/PushSubscription.js";

// web-push is CommonJS: Node may expose only named exports in ESM.
const webpush = webPushModule.default || webPushModule;

let configured = false;

/**
 * VAPID configuration is optional. Without keys, push is reported as
 * disabled and the app keeps using in-app notifications.
 */
export function configureWebPush() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    configured = false;
    return false;
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:support@driveeasy.local",
    publicKey,
    privateKey
  );
  configured = true;
  return true;
}

export function isPushConfigured() {
  return configured || configureWebPush();
}

export function getVapidPublicKey() {
  return isPushConfigured() ? process.env.VAPID_PUBLIC_KEY : "";
}

/**
 * Sends a browser push to every device the user subscribed. Expired
 * subscriptions (404/410) are removed. Failures never break the request that
 * triggered the notification.
 */
export async function sendPushToUser(userId, payload = {}) {
  if (!userId || !isPushConfigured()) return { sent: 0, skipped: true };
  const subscriptions = await PushSubscription.find({ user: userId });
  let sent = 0;

  await Promise.allSettled(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: subscription.keys },
          JSON.stringify({
            title: payload.title || "DriveEasy",
            body: payload.body || "",
            url: payload.url || "/",
            tag: payload.tag || undefined,
          }),
          { TTL: 3600 }
        );
        sent += 1;
        await PushSubscription.updateOne(
          { _id: subscription._id },
          { $set: { lastUsedAt: new Date() } }
        );
      } catch (error) {
        if ([404, 410].includes(Number(error?.statusCode))) {
          await PushSubscription.deleteOne({ _id: subscription._id });
        }
      }
    })
  );

  return { sent, skipped: false };
}
