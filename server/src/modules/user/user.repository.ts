import type { QueryFilter, UpdateQuery } from "mongoose";
import User, { type IUser } from "@/modules/user/user.model";

export const findByEmail = async (email: string) => {
  return await User.findOne({ email });
};

export const createUser = async (data: Partial<IUser>) => {
  return await User.create(data);
};

export const findById = async (id: string, select?: string) => {
  const query = User.findById(id);
  if (select) query.select(select);
  return await query;
};

export const findByIdAndUpdate = async (
  id: string,
  updates: UpdateQuery<IUser>,
  select?: string,
) => {
  const query = User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  });
  if (select) query.select(select);
  return await query;
};

export const findAll = async (
  skip = 0,
  limit = 10,
  select?: string,
  filter: QueryFilter<IUser> = {},
) => {
  const query = User.find(filter).skip(skip).limit(limit);
  if (select) query.select(select);
  return await query;
};

export const countDocuments = async (filter: QueryFilter<IUser> = {}) => {
  return await User.countDocuments(filter);
};

export const deleteById = async (id: string) => {
  return await User.findByIdAndDelete(id);
};
