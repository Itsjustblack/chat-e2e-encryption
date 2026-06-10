import { z } from "zod";

export const createMessageDto = z.object({
	content: z.string().min(1),
	senderId: z.number().int().positive(),
	receiverId: z.number().int().positive(),
});

export const updateMessageDto = z.object({
	content: z.string().min(1),
});

export type CreateMessageDto = z.infer<typeof createMessageDto>;
export type UpdateMessageDto = z.infer<typeof updateMessageDto>;
