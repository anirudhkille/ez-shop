import type { QueryFilter } from "mongoose";
import type { INewsletter } from "@/modules/newsletter/newsletter.model";
import Newsletter from "@/modules/newsletter/newsletter.model";

export const findOne = async (filter: QueryFilter<INewsletter>) => {
  return await Newsletter.findOne(filter).lean();
};

export const create = async (data: Partial<INewsletter>) => {
  return await Newsletter.create(data);
};

export const find = async (skip: number, limit: number) => {
  return await Newsletter.find()
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
};

export const countDocuments = async () => {
  return await Newsletter.countDocuments();
};
