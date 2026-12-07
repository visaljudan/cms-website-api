import { z } from "zod";
import { safeUrlSchema } from "../utils/query.js";

export const signupSchema = {
  body: z.object({
    name: z
      .string({ required_error: "Name is required." })
      .trim()
      .min(1, "Name is required.")
      .max(120),
    username: z
      .string({ required_error: "Username is required." })
      .trim()
      .toLowerCase()
      .min(3, "Username must be at least 3 characters.")
      .max(50)
      .regex(
        /^[a-z0-9_.-]+$/,
        "Username may only contain lowercase letters, numbers, '.', '_', '-'."
      ),
    email: z
      .string({ required_error: "Email is required." })
      .trim()
      .toLowerCase()
      .email("Invalid email format."),
    password: z
      .string({ required_error: "Password is required." })
      .min(8, "Password must be at least 8 characters long.")
      .max(128),
    avatar: safeUrlSchema.optional(),
  }),
};

export const signinSchema = {
  body: z.object({
    usernameOrEmail: z
      .string({ required_error: "Username or email is required." })
      .trim()
      .min(1, "Username or email is required."),
    password: z.string({ required_error: "Password is required." }).min(1, "Password is required."),
  }),
};

export const googleAuthSchema = {
  body: z.object({
    idToken: z
      .string({ required_error: "Google/Firebase idToken is required." })
      .trim()
      .min(10, "Invalid idToken."),
  }),
};

export const refreshTokenSchema = {
  body: z
    .object({
      refreshToken: z.string().trim().min(10).optional(),
    })
    .optional(),
};
