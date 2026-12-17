"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Greeting } from "./DashboardHome";

export function HomeGreeting() {
  const me = useQuery(api.users.me);
  return <Greeting firstName={me?.firstName ?? ""} />;
}
