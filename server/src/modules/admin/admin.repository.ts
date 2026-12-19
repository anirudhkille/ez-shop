import Admin, { type IAdmin } from "@/modules/admin/admin.model";
import type { QueryFilter, UpdateQuery } from "mongoose";

export const ADMIN_SAFE_SELECT =
  "-password -refreshToken -resetPasswordToken -resetPasswordExpires -tokenVersion";

export const findByEmail = async (email: string) => {
  return await Admin.findOne({ email });
};

export const findById = async (id: string, select?: string) => {
  const query = Admin.findById(id);
  if (select) query.select(select);
  return await query;
};

export const findByIdAndUpdate = async (
  id: string,
  data: UpdateQuery<IAdmin>,
  select?: string,
) => {
  const query = Admin.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });
  if (select) query.select(select);
  return await query;
};

export const findOne = async (filter: QueryFilter<IAdmin>) => {
  return await Admin.findOne(filter);
};

export const listActiveSessions = async (limit = 50) => {
  return await Admin.find({ refreshToken: { $exists: true, $ne: null } })
    .select("name email updatedAt")
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
};
