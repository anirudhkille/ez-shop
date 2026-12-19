export type IPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type IPaginatedResponse<T> = {
  success: boolean;
  message: string;
  data: T[];
  pagination?: IPagination;
}

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
}
