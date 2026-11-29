import { asyncHandler } from "@/utils/async-handler";
import { param } from "@/utils/params";
import { sendResponse } from "@/utils/response";
import type { Request, Response } from "express";
import * as addressService from "@/modules/address/address.service";

export const postAddress = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.user!;
  const address = await addressService.createAddress(id, req.body);

  return sendResponse(res, 201, "Address created successfully", address);
});

export const getAddressByUser = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.user!;
    const address = await addressService.getAddressByUser(id);

    return sendResponse(res, 200, "Address fetched successfully", address);
  },
);

export const updateAddress = asyncHandler(
  async (req: Request, res: Response) => {
    const address = await addressService.updateAddress(
      param(req.params.id),
      req.user!._id,
      req.body,
    );

    return sendResponse(res, 200, "Address updated successfully", address);
  },
);

export const deleteAddress = asyncHandler(
  async (req: Request, res: Response) => {
    const address = await addressService.deleteAddress(
      param(req.params.id),
      req.user!._id,
    );

    return sendResponse(res, 200, "Address deleted successfully", address);
  },
);
