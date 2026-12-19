import Session, { type ISession } from "@/modules/user/session.model";

export const create = async (data: Partial<ISession>) => {
  return await Session.create(data);
};

export const findByKey = async (key: string) => {
  return await Session.findOne({ key });
};

export const deleteByKey = async (key: string) => {
  return await Session.deleteOne({ key });
};

/** Removes every token tied to an account: refresh plus any pending signup. */
export const deleteForUser = async (userId: string, email?: string) => {
  const keys = [`refresh:${userId}`];

  if (email) keys.push(`signup:${email}`);

  return await Session.deleteMany({ key: { $in: keys } });
};

/** Insert or replace, for deterministic keys such as `signup:<email>`. */
export const upsert = async (key: string, value: string, expiresAt: Date) => {
  return await Session.findOneAndUpdate(
    { key },
    { value, expiresAt },
    { upsert: true, new: true },
  );
};

/** Atomically read and remove, so a stored token can only be claimed once. */
export const consume = async (key: string) => {
  return await Session.findOneAndDelete({ key });
};

export const consumeUnexpired = async (key: string) => {
  return await Session.findOneAndDelete({
    key,
    expiresAt: { $gt: new Date() },
  });
};

/** Swap a stored token only while it still matches, blocking replay. */
export const rotate = async (
  key: string,
  currentValue: string,
  nextValue: string,
  expiresAt: Date,
) => {
  return await Session.findOneAndUpdate(
    { key, value: currentValue, expiresAt: { $gt: new Date() } },
    { value: nextValue, expiresAt },
    { new: true },
  );
};

/** Active refresh sessions, for the admin security dashboard. */
export const listActiveRefreshSessions = async (limit = 50) => {
  return await Session.find({
    key: { $regex: /^refresh:/ },
    expiresAt: { $gt: new Date() },
  })
    .select("key expiresAt createdAt updatedAt")
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
};

export const countActiveRefreshSessions = async () => {
  return await Session.countDocuments({
    key: { $regex: /^refresh:/ },
    expiresAt: { $gt: new Date() },
  });
};
