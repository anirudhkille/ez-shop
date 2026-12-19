export type TReview = {
  id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  firstName: string;
  lastInitial?: string;
}

export type TPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type TReviewDraft = {
  rating: number;
  comment?: string;
}
