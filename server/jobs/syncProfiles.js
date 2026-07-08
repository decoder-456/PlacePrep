import cron from "node-cron";
import User from "../models/User.js";
import { getCFData } from "../services/codeforces.service.js";
import { getGitHubData } from "../services/github.service.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Every 6 hours — sync all connected user profiles
cron.schedule("0 */6 * * *", async () => {
  console.log("[sync] Starting platform sync job");
  const users = await User.find({
    $or: [
      { "cpHandles.codeforces":      { $exists: true, $ne: "" } },
      { "cpHandles.github":          { $exists: true, $ne: "" } },
    ],
  }).select("cpHandles");

  for (const user of users) {
    try {
      if (user.cpHandles?.codeforces) {
        await getCFData(user.cpHandles.codeforces);
        await sleep(3000);          // 3s gap — CF rate limit
      }
      if (user.cpHandles?.github) {
        await getGitHubData(user.cpHandles.github);
        await sleep(1000);
      }
    } catch (err) {
      console.error(`[sync] Failed for user ${user._id}:`, err.message);
    }
  }
  console.log("[sync] Done");
});
