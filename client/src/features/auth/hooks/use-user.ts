import { useNavigate } from "react-router";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import { getErrorMessage } from "@/shared/lib/api-error";

import {
  changePassword,
  forgotPassword,
  getProfile,
  postLogin,
  postSignup,
  resetPassword,
  updateProfile,
  verifySignupOTP,
} from "../api/user";
import { useUserStore } from "../store/user-store";
import type { TLogin, TSignup, TUser, TVerifyEmail } from "../types";

export const useProfile = () => {
  const { token } = useUserStore();

  return useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: !!token,
    staleTime: 60_000,
  });
};

export const useSignup = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (formData: TSignup) => postSignup(formData),

    onSuccess: (res, variables) => {
      toast.success(res.message || "OTP sent to your mail");

      navigate("/verify-email", {
        state: { email: variables.email },
      });
    },

    onError: (error) => {
      toast.error(getErrorMessage(error, "Signup failed"));
    },
  });
};

export const useVerifySignupOTP = () => {
  const { setUser } = useUserStore();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (data: TVerifyEmail) => verifySignupOTP(data),

    onSuccess: (res) => {
      toast.success("Account verified");

      setUser({
        name: res.data.name,
        email: res.data.email,
        token: res.data.token,
      });

      navigate("/");
    },

    onError: (error) => {
      toast.error(getErrorMessage(error, "Invalid OTP"));
    },
  });
};

export const useLogin = () => {
  const { setUser } = useUserStore();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (formData: TLogin) => postLogin(formData),
    onSuccess: (res) => {
      toast.success("Logged in successfully");
      setUser({
        name: res.data.name,
        email: res.data.email,
        token: res.data.token,
      });
      navigate("/");
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, "An error occurred while logging in.")
      );
    },
  });
};

export const useForgotPassword = () => {
  return useMutation({
    mutationFn: (email: string) => forgotPassword(email),
    onSuccess: () => {
      toast.success("Password reset link has been sent to your email.");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Could not send the reset email."));
    },
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationFn: ({
      token,
      newPassword,
    }: {
      token: string;
      newPassword: string;
    }) => resetPassword(token, newPassword),
    onSuccess: () => {
      toast.success("Password reset successfully");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Could not reset your password."));
    },
  });
};

export const useUpdatePassword = () => {
  return useMutation({
    mutationFn: (formData: { currentPassword: string; newPassword: string }) =>
      changePassword(formData),
    onSuccess: () => {
      toast.success("Password updated successfully");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to update password"));
    },
  });
};

export const useUpdateProfile = () => {
  const { setUser } = useUserStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: Partial<TUser>) => updateProfile(formData),
    onSuccess: (res) => {
      toast.success("User profile updated successfully");
      setUser({
        name: res.data.name,
        email: res.data.email,
        token: res.data.token,
      });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, "An error occurred while updating profile.")
      );
    },
  });
};
