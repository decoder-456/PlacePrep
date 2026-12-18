import cron from "node-cron";
import User from "../models/User.js";
import { aggregateUserCpStats } from "../services/cpAggregator.service.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every 6 hours — refresh full CpStats for all users with linked handles
cron.schedule("0 */6 * * *", async () => {
  console.log("[sync] Starting 6-hour CP & GitHub sync job");
  try {
    const users = await User.find({
      $or: [
        { "cpHandles.leetcode": { $exists: true, $ne: "" } },
        { "cpHandles.codeforces": { $exists: true, $ne: "" } },
        { "cpHandles.codechef": { $exists: true, $ne: "" } },
        { "cpHandles.atcoder": { $exists: true, $ne: "" } },
        { "cpHandles.github": { $exists: true, $ne: "" } },
      ],
    })
      .select("_id cpHandles")
      .lean();

    for (const user of users) {
      try {
        await aggregateUserCpStats(user._id, user.cpHandles, {
          forceRefresh: true,
        });
        await sleep(2500);
      } catch (err) {
        console.error(`[sync] Failed for user ${user._id}:`, err.message);
      }
    }
    console.log(`[sync] Completed for ${users.length} user(s)`);
  } catch (err) {
    console.error("[sync] Job error:", err.message);
  }
});
