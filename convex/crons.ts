import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

// docs/02-architecture.md §5. More jobs (payouts, maturities, campaigns, snapshots) are added in later phases.
const crons = cronJobs();

crons.daily("clean orphaned uploads", { hourUTC: 3, minuteUTC: 7 }, internal.files.cleanupOrphans, {});

export default crons;
