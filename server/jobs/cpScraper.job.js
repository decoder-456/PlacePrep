import cron from "node-cron";
import User from "../models/User.js";
import { aggregateUserCpStats } from "../services/cpAggregator.service.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const syncAllUsers = async () => {
  console.log(
    "[CPScraper] Starting scheduled sync at",
    new Date().toISOString(),
  );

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
        console.error(`[CPScraper] Failed for user ${user._id}:`, err.message);
      }
    }

    console.log(`[CPScraper] Finished syncing ${users.length} user(s)`);
  } catch (err) {
    console.error("[CPScraper] Sync job failed:", err.message);
  }
};

export const startCpScraperJob = () => {
  cron.schedule("30 */6 * * *", syncAllUsers, { timezone: "UTC" });
  if (process.env.RUN_SYNC_ON_START === "true") {
    syncAllUsers();
  }
};

export default { startCpScraperJob, syncAllUsers };
