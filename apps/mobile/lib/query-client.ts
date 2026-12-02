import { QueryClient } from "@tanstack/react-query";

/**
 * The app's one QueryClient. It lives here rather than in app/_layout.tsx so
 * that signing out can clear it (lib/api.ts): otherwise the next person to use
 * the device briefly sees the previous user's cached data.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 30, gcTime: 1000 * 60 * 5, retry: 1 },
  },
});
