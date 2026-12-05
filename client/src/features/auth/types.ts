export type TSignup = {
  name: string;
  email: string;
  password: string;
};

export type TVerifyEmail = {
  email: string;
  otp: string;
};

export type TLogin = {
  email: string;
  password: string;
};

export type TUser = {
  _id?: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
  avatar?: string;
  createdAt?: string;
};
