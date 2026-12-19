import bcrypt from "bcrypt";

/**
 * A valid bcrypt hash used only to equalize the cost of a login attempt for an
 * unknown account with one for an existing account, so response timing does
 * not reveal whether an email is registered.
 */
const DUMMY_PASSWORD_HASH =
  "$2b$10$FsKEneyTrH5Q3q0FarmSkejlTsdZ5MNtSAq3MQy1RDlRQRi15n5sO";

export const verifyDummyPassword = (password: string) =>
  bcrypt.compare(password, DUMMY_PASSWORD_HASH);
