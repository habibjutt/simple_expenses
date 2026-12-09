import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { billing } from "@simple-expenses/api";
import type { Subscription } from "@simple-expenses/types";
import {
  getOfferings,
  restorePurchases,
  checkEntitlement,
} from "../lib/revenuecat";
import RevenueCatUI, { PAYWALL_RESULT } from "react-native-purchases-ui";
import { hasPaidPlan } from "../lib/subscription-state";
import { qk } from "../lib/query-keys";

export const ACTIVATION_POLL_MS = 2_000;
export const ACTIVATION_TIMEOUT_MS = 20_000;
export const ACTIVATION_REQUEST_TIMEOUT_MS = 8_000;

/** Rejects if the promise has not settled in `ms`, so a hung request can't hold a poll open. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/** True when the paywall result means a purchase or restore went through in the store. */
export function paywallCompleted(result: PAYWALL_RESULT): boolean {
  return result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED;
}

export type ActivationState = "idle" | "waiting" | "active" | "timeout";

/**
 * After a store purchase or restore, the server only learns about it when the
 * RevenueCat webhook lands. Poll `billing.subscription` every 2 s for up to 20 s
 * until it reports a paid plan, then refresh everything that depends on the plan.
 * The poller stops on unmount.
 */
export function useActivationPoll() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<ActivationState>("idle");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const run = useRef(0);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    run.current += 1; // ignores any request still in flight
  }, []);

  // Leaving mid-poll: stop, and refresh what a stale plan would leave behind (dashboard banner, limits).
  useEffect(
    () => () => {
      const wasPolling = timer.current !== null;
      stop();
      if (wasPolling) {
        for (const queryKey of [qk.subscription, qk.me, qk.dashboard]) {
          queryClient.invalidateQueries({ queryKey });
        }
      }
    },
    [stop, queryClient],
  );

  const start = useCallback(() => {
    stop();
    const id = run.current;
    const startedAt = Date.now();
    let busy = false;
    setState("waiting");

    const finish = (next: ActivationState) => {
      stop();
      setState(next);
      if (next === "active") {
        // Everything that depends on the plan: limits, "me", dashboard, lists...
        queryClient.invalidateQueries({
          // Everything except the store's offerings (they don't depend on the plan)
          predicate: (q) => q.queryKey[1] !== qk.revenuecat.offerings[1] || q.queryKey[0] !== qk.revenuecat.offerings[0],
        });
      } else {
        queryClient.invalidateQueries({ queryKey: qk.subscription });
      }
    };

    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        const sub = await withTimeout(billing.subscription(), ACTIVATION_REQUEST_TIMEOUT_MS);
        if (id !== run.current) return;
        queryClient.setQueryData(qk.subscription, sub);
        if (hasPaidPlan(sub)) return finish("active");
      } catch {
        // Network blip: keep trying until the time is up.
      } finally {
        busy = false;
      }
      if (id === run.current && Date.now() - startedAt >= ACTIVATION_TIMEOUT_MS) {
        finish("timeout");
      }
    };

    void tick();
    timer.current = setInterval(tick, ACTIVATION_POLL_MS);
  }, [queryClient, stop]);

  return { state, start, stop };
}

/**
 * Fetch subscription status from the backend.
 * This is the source of truth — reflects Stripe AND RevenueCat purchases.
 */
export function useSubscription() {
  return useQuery<Subscription>({
    queryKey: qk.subscription,
    queryFn: () => billing.subscription(),
    staleTime: 60_000,
  });
}

/**
 * Fetch RevenueCat offerings (available packages for purchase).
 */
export function useOfferings() {
  return useQuery({
    queryKey: qk.revenuecat.offerings,
    queryFn: () => getOfferings(),
    staleTime: 5 * 60_000,
  });
}

/**
 * Present the RevenueCat paywall and handle the result.
 * Returns true if a purchase or restore was completed.
 */
export function usePresentPaywall() {
  return useMutation({
    mutationFn: async () => {
      // Always shown (not "if needed"): a Pro user can still upgrade to Premium.
      // The plans on it come from the current offering in the RevenueCat dashboard.
      return RevenueCatUI.presentPaywall();
    },
    // The screen starts useActivationPoll when paywallCompleted(result).
  });
}

/**
 * Restore previous purchases. Required by App Store guidelines.
 */
export function useRestorePurchases() {
  return useMutation({
    // True when the store reports an active entitlement; the screen then polls the server.
    mutationFn: () => restorePurchases(),
  });
}

/**
 * Check RevenueCat entitlement status directly (client-side).
 */
export function useEntitlement() {
  return useQuery({
    queryKey: qk.revenuecat.entitlement,
    queryFn: () => checkEntitlement(),
    staleTime: 60_000,
  });
}
