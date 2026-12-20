import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getCategories } from "../api/category";

export const useCategories = () => {
  return useQuery({
    queryFn: getCategories,
    queryKey: ["category"],
    placeholderData: keepPreviousData,
    select: (res) => res.data,
  });
};
