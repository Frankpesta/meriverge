import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

// docs/02-architecture.md §5. Campaigns are added in Phase 9.
const crons = cronJobs();

crons.interval("process due payouts", { minutes: 15 }, internal.investments.processDuePayouts, {});
crons.interval("process maturities", { minutes: 15 }, internal.investments.processMaturities, {});
crons.daily("clean orphaned uploads", { hourUTC: 3, minuteUTC: 7 }, internal.files.cleanupOrphans, {});

crons.hourly("refresh platform totals", { minuteUTC: 2 }, internal.admin.dashboard.refreshTotals, {});
crons.daily("snapshot admin overview days", { hourUTC: 0, minuteUTC: 10 }, internal.admin.dashboard.snapshotDays, {});

export default crons;
