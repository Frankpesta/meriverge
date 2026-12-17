export const WITHDRAWAL_LABEL: Record<string, string> = { pending: "Pending", completed: "Completed", rejected: "Rejected", cancelled: "Cancelled" };
export function withdrawalTone(status: string): "pending" | "success" | "danger" | "neutral" {
  return status === "pending" ? "pending" : status === "completed" ? "success" : status === "rejected" ? "danger" : "neutral";
}
