import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

// docs/02-architecture.md §5. Campaigns and daily snapshots are added in later phases.
const crons = cronJobs();

crons.interval("process due payouts", { minutes: 15 }, internal.investments.processDuePayouts, {});
crons.interval("process maturities", { minutes: 15 }, internal.investments.processMaturities, {});
crons.daily("clean orphaned uploads", { hourUTC: 3, minuteUTC: 7 }, internal.files.cleanupOrphans, {});

export default crons;
