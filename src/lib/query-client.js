import { QueryClient } from "@tanstack/react-query";

// The SPA uses one client for its browser session and page data.
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false },
    },
  });
