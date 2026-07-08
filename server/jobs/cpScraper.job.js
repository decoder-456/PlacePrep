import cron from 'node-cron';
import User from '../models/User.js';
import CpStats from '../models/CpStats.js';
import { aggregateUserCpStats } from '../services/cpAggregator.service.js';

const BATCH_SIZE = 5; // Process 5 users at a time to avoid overwhelming scrapers

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const syncAllUsers = async () => {
  console.log('[CPScraper] Starting scheduled sync at', new Date().toISOString());

  try {
    // Find all users with at least one CP handle set
    const users = await User.find({
      $or: [
        { 'cpHandles.leetcode': { $exists: true, $ne: '' } },
        { 'cpHandles.codeforces': { $exists: true, $ne: '' } },
        { 'cpHandles.codechef': { $exists: true, $ne: '' } },
        { 'cpHandles.atcoder': { $exists: true, $ne: '' } },
        { 'cpHandles.github': { $exists: true, $ne: '' } },
      ],
    })
      .select('_id cpHandles name')
      .lean();

    console.log(`[CPScraper] Found ${users.length} users to sync`);

    let successCount = 0;
    let failCount = 0;

    // Process sequentially to avoid rate-limiting and OOM errors from Puppeteer
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      try {
        await CpStats.findOneAndUpdate(
          { user: user._id },
          { $set: { syncStatus: 'syncing' } },
          { upsert: true }
        );

        await aggregateUserCpStats(user._id, user.cpHandles);
        console.log(`[CPScraper] Synced: ${user.name} (${user._id})`);
        successCount++;
      } catch (err) {
        failCount++;
        console.error(`[CPScraper] Error syncing ${user.name}:`, err.message);
      }

      // Pause between users to avoid rate limiting (e.g. Codeforces)
      if (i < users.length - 1) {
        await sleep(2000);
      }
    }

    console.log(
      `[CPScraper] Sync complete — Success: ${successCount}, Failed: ${failCount} at ${new Date().toISOString()}`
    );
  } catch (err) {
    console.error('[CPScraper] Fatal error during sync:', err.message);
  }
};

/**
 * Start the CP scraper cron job.
 * Runs every 6 hours: 0 6 * * *
 */
export const startCpScraperJob = () => {
  // Run every 6 hours
  cron.schedule('0 */6 * * *', syncAllUsers, {
    scheduled: true,
    timezone: 'UTC',
  });

  console.log('[CPScraper] Cron job scheduled — runs every 6 hours');

  // Optionally run immediately on startup in production
  if (process.env.NODE_ENV === 'production' && process.env.RUN_SYNC_ON_START === 'true') {
    setTimeout(syncAllUsers, 5000);
  }
};

export { syncAllUsers };
export default { startCpScraperJob, syncAllUsers };
