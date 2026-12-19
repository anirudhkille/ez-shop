import type { QueryFilter } from "mongoose";

import AuditLog, { type IAuditLog } from "@/modules/audit/audit.model";

export const create = async (data: Partial<IAuditLog>) =>
  await AuditLog.create(data);

export const findMany = async (
  filter: QueryFilter<IAuditLog>,
  skip: number,
  limit: number,
) =>
  await AuditLog.find(filter)
    .select("-expiresAt -__v")
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

export const countDocuments = async (filter: QueryFilter<IAuditLog>) =>
  await AuditLog.countDocuments(filter);

export const findRecent = async (since: Date, limit: number) =>
  await AuditLog.find({ createdAt: { $gte: since } })
    .select("-expiresAt -__v")
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();
