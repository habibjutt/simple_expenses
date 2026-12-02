"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import * as dashboard from "@/lib/services/dashboard";

export type DashboardInvoice = dashboard.DashboardInvoice;
export type DashboardNextBill = dashboard.DashboardNextBill;
export type DashboardData = dashboard.DashboardData;

/** The calculation lives in lib/services/dashboard.ts, which GET /api/v1/dashboard shares. */
export async function getDashboardData(): Promise<DashboardData> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("Unauthorized");
  return dashboard.getDashboardData(session.user.id);
}
