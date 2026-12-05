import type { TApiResponse } from "@/shared/lib/api-response";
import { axiosInstance } from "@/shared/lib/axios-instance";

import type {
  TCreateReturnPayload,
  TReturnDetail,
  TReturnListParams,
  TReturnPhotoUpload,
  TReturnSummary,
} from "../types";

export const createReturn = async (payload: TCreateReturnPayload) => {
  const res = await axiosInstance.post<TApiResponse<TReturnDetail>>(
    "/returns",
    payload
  );

  return res.data;
};

export const getMyReturns = async (params: TReturnListParams = {}) => {
  const res = await axiosInstance.get<TApiResponse<TReturnSummary[]>>(
    "/returns/my",
    { params }
  );

  return res.data;
};

export const getMyReturn = async (id: string) => {
  const res = await axiosInstance.get<TApiResponse<TReturnDetail>>(
    `/returns/my/${id}`
  );

  return res.data;
};

export const cancelMyReturn = async (id: string) => {
  const res = await axiosInstance.patch<TApiResponse<TReturnDetail>>(
    `/returns/my/${id}/cancel`
  );

  return res.data;
};

export const uploadReturnPhoto = async (
  file: File,
  onProgress?: (percent: number) => void
) => {
  const formData = new FormData();
  formData.append("file", file);

  const res = await axiosInstance.post<TApiResponse<TReturnPhotoUpload>>(
    "/returns/photos",
    formData,
    {
      onUploadProgress: (event) => {
        if (!event.total) return;
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      },
    }
  );

  return res.data;
};
