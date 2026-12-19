import type { UpdateQuery } from "mongoose";
import type { IAddress } from "@/modules/address/address.model";
import Address from "@/modules/address/address.model";

export const create = async (data: Partial<IAddress>) => {
  return await Address.create(data);
};

export const findById = async (id: string) => {
  return await Address.findById(id);
};

export const findByUser = async (userId: string) => {
  return await Address.find({ user: userId });
};

export const findByIdAndUpdate = async (
  id: string,
  userId: string,
  data: UpdateQuery<IAddress>,
) => {
  return await Address.findByIdAndUpdate({ _id: id, user: userId }, data, {
    new: true,
  });
};

export const findByIdAndDelete = async (id: string, userId: string) => {
  return await Address.findByIdAndDelete({ _id: id, user: userId });
};

export const deleteByUser = async (userId: string) => {
  return await Address.deleteMany({ user: userId });
};
