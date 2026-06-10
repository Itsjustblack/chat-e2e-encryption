import { z } from "zod";

export const createUserDto = z.object({
	username: z.string().min(1),
	password: z.string().min(6),
});

export const updateUserDto = z.object({
	username: z.string().min(1).optional(),
	password: z.string().min(6).optional(),
});

export type UserDto = z.infer<typeof createUserDto>;
export type UpdateUserDto = z.infer<typeof updateUserDto>;
