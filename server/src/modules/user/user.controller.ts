import type { Request, Response } from "express";
import { asyncHandler } from "@/utils/async-handler";
import { param } from "@/utils/params";
import { env } from "@/config/env.config";
import * as userService from "@/modules/user/user.service";
import {
  getGoogleTokens,
  getGoogleUser,
  isAllowedPostAuthRedirect,
  verifyGoogleIdToken,
} from "@/modules/user/user.google";
import { sendResponse } from "@/utils/response";
import {
  clearRefreshCookieOptions,
  refreshCookieOptions,
} from "@/utils/cookies";
import { AppError } from "@/utils/app-error";
import { requestSecurityContext } from "@/modules/security/security.service";
import crypto from "crypto";

/** The app has no cookie jar, so it also gets the refresh token in the body. */
const appRefresh = (client: string | undefined, refreshToken: string) =>
  client === "app" ? { refreshToken } : {};

export const signUp = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password } = req.body;
  await userService.signUp(name, email, password);

  return sendResponse(res, 201, "OTP sent to email", { sent: true });
});

export const verifySignupOTP = asyncHandler(
  async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const result = await userService.verifySignupOTP(email, otp);

    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());

    return sendResponse(res, 201, "Account verified successfully", {
      ...result.user,
      token: result.accessToken,
      ...appRefresh(req.body.client, result.refreshToken),
    });
  },
);

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await userService.login(
    email,
    password,
    requestSecurityContext(req),
  );

  res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());

  return sendResponse(res, 200, "Login successful", {
    ...result.user,
    token: result.accessToken,
    ...appRefresh(req.body.client, result.refreshToken),
  });
});

export const forgotPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { email } = req.body;
    await userService.forgotPassword(email);

    return sendResponse(res, 200, "Reset OTP sent", { sent: true });
  },
);

export const resetPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { token, newPassword } = req.body;
    await userService.resetPassword(
      token,
      newPassword,
      requestSecurityContext(req),
    );

    return sendResponse(res, 200, "Password reset successful", {
      reset: true,
    });
  },
);

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getProfile(req.user!._id);

  return sendResponse(res, 200, "Profile fetched successfully", user);
});

export const updatePassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { currentPassword, newPassword } = req.body;
    await userService.updatePassword(
      req.user!._id,
      currentPassword,
      newPassword,
      requestSecurityContext(req),
    );

    return sendResponse(res, 200, "Password updated successfully", {
      updated: true,
    });
  },
);

export const updateProfile = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.updateProfile(req.user!._id, req.body);

    return sendResponse(res, 200, "Profile updated successfully", user);
  },
);

export const refreshToken = asyncHandler(
  async (req: Request, res: Response) => {
    const token = req.cookies.refreshToken;
    const result = await userService.refreshToken(token);

    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());

    return sendResponse(res, 200, "Access token refreshed", {
      token: result.accessToken,
    });
  },
);

/** App-only refresh; the browser keeps using the cookie route. */
export const appRefreshToken = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await userService.refreshToken(req.body.refreshToken);

    return sendResponse(res, 200, "Access token refreshed", {
      token: result.accessToken,
      refreshToken: result.refreshToken,
    });
  },
);

export const googleMobileLogin = asyncHandler(
  async (req: Request, res: Response) => {
    let profile;

    try {
      profile = await verifyGoogleIdToken(req.body.idToken);
    } catch {
      throw new AppError("Google sign-in failed", 401);
    }

    const result = await userService.googleLogin(
      {
        email: profile.email,
        name: profile.name,
        googleId: profile.id,
        avatar: profile.picture,
      },
      requestSecurityContext(req),
    );

    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());

    return sendResponse(res, 200, "Signed in with Google", {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
    });
  },
);

export const logout = asyncHandler(async (req: Request, res: Response) => {
  // The app has no cookie, so it passes the token it holds.
  const appToken =
    req.body?.client === "app" ? req.body?.refreshToken : undefined;
  const token = appToken ?? req.cookies.refreshToken;

  await userService.logout(token, requestSecurityContext(req));

  res.clearCookie("refreshToken", clearRefreshCookieOptions());

  return sendResponse(res, 200, "Logged out successfully", {
    loggedOut: true,
  });
});

export const getAllUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const result = await userService.getAllUsers(page, limit, {
    search: typeof req.query.search === "string" ? req.query.search : undefined,
    role: typeof req.query.role === "string" ? req.query.role : undefined,
  });

  return sendResponse(
    res,
    200,
    "Users fetched successfully",
    result.items,
    result.pagination,
  );
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getUserById(param(req.params.id));

  return sendResponse(res, 200, "User fetched successfully", user);
});

export const getUserAdminDetail = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await userService.getUserAdminDetail(param(req.params.id));

    return sendResponse(res, 200, "User details fetched successfully", result);
  },
);

export const deleteUserById = asyncHandler(
  async (req: Request, res: Response) => {
    await userService.deleteUserById(param(req.params.id));

    return sendResponse(res, 200, "User deleted successfully", {
      deleted: true,
    });
  },
);

const OAUTH_STATE_COOKIE = "oauth_state";
const OAUTH_REDIRECT_COOKIE = "oauth_redirect";

const oauthCookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 10 * 60 * 1000,
  path: "/",
});

export const googleAuth = asyncHandler((req: Request, res: Response) => {
  const state = crypto.randomBytes(32).toString("hex");

  res.cookie(OAUTH_STATE_COOKIE, state, oauthCookieOptions());

  if (isAllowedPostAuthRedirect(req.query.redirect_uri)) {
    res.cookie(
      OAUTH_REDIRECT_COOKIE,
      req.query.redirect_uri,
      oauthCookieOptions(),
    );
  }

  return Promise.resolve(res.redirect(userService.googleAuthURL(state)));
});

function readOAuthRequest(req: Request) {
  return {
    code: String(req.query.code ?? ""),
    returnedState: String(req.query.state ?? ""),
    expectedState: String(req.cookies?.[OAUTH_STATE_COOKIE] ?? ""),
    redirectTarget: req.cookies?.[OAUTH_REDIRECT_COOKIE],
  };
}

function oauthStateMatches(returned: string, expected: string) {
  const a = Buffer.from(returned);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const googleCallback = asyncHandler(
  async (req: Request, res: Response) => {
    const { code, returnedState, expectedState, redirectTarget } =
      readOAuthRequest(req);

    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });
    res.clearCookie(OAUTH_REDIRECT_COOKIE, { path: "/" });

    const fail = (reason: string) =>
      res.redirect(
        `${env.CLIENT_URL}/login?error=google_auth_failed&reason=${reason}`,
      );

    if (!code) return fail("no_code");
    if (!expectedState || !returnedState) return fail("missing_state");
    if (!oauthStateMatches(returnedState, expectedState)) {
      return fail("state_mismatch");
    }

    const target = isAllowedPostAuthRedirect(redirectTarget)
      ? redirectTarget
      : `${env.CLIENT_URL}/auth/callback`;

    const tokens = await getGoogleTokens(code);
    const profile = await getGoogleUser(tokens.access_token);

    const result = await userService.googleLogin(
      {
        email: profile.email,
        name: profile.name,
        googleId: profile.id,
        avatar: profile.picture,
      },
      requestSecurityContext(req),
    );

    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());

    const params = new URLSearchParams({
      accessToken: result.accessToken,
      name: result.user.name ?? "",
      email: result.user.email ?? "",
    });

    return res.redirect(`${target}?${params}`);
  },
);
