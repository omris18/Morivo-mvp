// Delivery options shared by every push Morivo sends. One FCM message reaches the website
// (webpush) and the installed apps: Android (heads-up, with sound) and iPhone (APNs banner with
// sound). Merged into admin.messaging().sendEachForMulticast({...}).
const PUSH_DELIVERY = {
  webpush: { fcmOptions: { link: "/" } },
  android: { priority: "high", notification: { sound: "default", color: "#6D4FD8" } },
  apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default" } } },
};
module.exports = { PUSH_DELIVERY };
