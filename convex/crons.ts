import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

// docs/02-architecture.md §5.
const crons = cronJobs();

crons.interval("process due payouts", { minutes: 15 }, internal.investments.processDuePayouts, {});
crons.interval("process maturities", { minutes: 15 }, internal.investments.processMaturities, {});
crons.daily("clean orphaned uploads", { hourUTC: 3, minuteUTC: 7 }, internal.files.cleanupOrphans, {});

crons.hourly("refresh platform totals", { minuteUTC: 2 }, internal.admin.dashboard.refreshTotals, {});
crons.daily("snapshot admin overview days", { hourUTC: 0, minuteUTC: 10 }, internal.admin.dashboard.snapshotDays, {});
crons.interval("send scheduled emails", { minutes: 5 }, internal.admin.emails.dispatchScheduled, {});

export default crons;
