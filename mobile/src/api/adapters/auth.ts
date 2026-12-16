import { z } from "zod";
import { SERVER_ROLES } from "@/constants/enums";
import { zodAdapter } from "../response";

const tokenUserSchema = z
  .object({
    id: z.string().trim().min(1),
    username: z.string().optional(),
    email: z.string().trim().min(1),
    role: z.enum(SERVER_ROLES),
    isActive: z.boolean().refine((isActive) => isActive, {
      message: "User must be active",
    }),
  })
  .transform((user) => ({ ...user, username: user.username ?? user.email }));

// Core can return a token pair without a user profile.
const tokenResponseSchema = z.object({
  accessToken: z.string().refine((token) => token.trim().length > 0),
  refreshToken: z.string().min(1),
  user: tokenUserSchema.optional(),
});

const registeredUserSchema = z.object({
  id: z.string(),
  username: z.string().optional(),
  email: z.string(),
  role: z.string(),
  isActive: z.boolean(),
  createdAt: z.string().optional(),
});

const registerResponseSchema = z
  .union([
    z.object({
      id: z.string(),
      username: z.string(),
      email: z.string(),
      role: z.string(),
      isActive: z.boolean(),
      createdAt: z.string().optional(),
    }),
    z.object({ message: z.string(), user: registeredUserSchema }),
  ])
  .transform((value) => {
    if ("id" in value) return value;
    return {
      id: value.user.id,
      username: value.user.username ?? value.user.email,
      email: value.user.email,
      role: value.user.role,
      isActive: value.user.isActive,
      createdAt: value.user.createdAt,
    };
  });

const otpResponseSchema = z.object({ message: z.string() });
export const tokenResponseAdapter = zodAdapter(tokenResponseSchema);
export const registerResponseAdapter = zodAdapter(registerResponseSchema);
export const otpResponseAdapter = zodAdapter(otpResponseSchema);

const deleteAccountResponseSchema = z.object({
  message: z.string(),
  scheduledDeletionAt: z.string().optional(),
});
const userSessionsResponseSchema = z.object({
  userId: z.string(),
  sessions: z.array(z.string()),
  count: z.number(),
});
export const deleteAccountResponseAdapter = zodAdapter(deleteAccountResponseSchema);
export const userSessionsResponseAdapter = zodAdapter(userSessionsResponseSchema);
