import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useUserStore } from "@/features/auth";

import {
  cancelMyReturn,
  createReturn,
  getMyReturn,
  getMyReturns,
} from "../api/returns";
import type {
  TCreateReturnPayload,
  TReturnStatus,
  TReturnSummary,
} from "../types";

const RETURNS_KEY = "returns";

/** Flattens the paged response into a single newest-first list. */
export const useMyReturnsList = (status?: TReturnStatus) => {
  const { token } = useUserStore();

  const query = useInfiniteQuery({
    queryKey: [RETURNS_KEY, "list", "infinite", status ?? "all"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getMyReturns({ page: pageParam, limit: 10, status }),
    getNextPageParam: (lastPage) => {
      const { page, totalPages } = lastPage.pagination ?? {};

      return page !== undefined && totalPages !== undefined && page < totalPages
        ? page + 1
        : undefined;
    },
    enabled: !!token,
  });

  const returns: TReturnSummary[] =
    query.data?.pages.flatMap((page) => page.data) ?? [];

  return { ...query, returns };
};

export const useReturnDetail = (id: string) =>
  useQuery({
    queryKey: [RETURNS_KEY, "detail", id],
    queryFn: () => getMyReturn(id),
    enabled: !!id,
  });

export const useCreateReturn = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TCreateReturnPayload) => createReturn(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [RETURNS_KEY] });
    },
  });
};

export const useCancelReturn = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cancelMyReturn(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: [RETURNS_KEY] });
      queryClient.invalidateQueries({ queryKey: [RETURNS_KEY, "detail", id] });
    },
  });
};
