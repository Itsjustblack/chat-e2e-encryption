import type { NextFunction, Request, Response } from "express";
import { createMessageDto, updateMessageDto } from "../dto/message.dto.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import {
	findAllMessages,
	findMessageById,
	createMessage,
	updateMessage,
	deleteMessage,
} from "../services/message.service.js";
import { findUserById } from "../services/user.service.js";

export async function getAll(_req: Request, res: Response, next: NextFunction) {
	try {
		const messages = await findAllMessages();
		res.json(messages);
	} catch (err) {
		next(err);
	}
}

export async function getById(req: Request, res: Response, next: NextFunction) {
	try {
		const message = await findMessageById(Number(req.params.id));
		if (!message) throw new NotFoundError("Message");
		res.json(message);
	} catch (err) {
		next(err);
	}
}

export async function create(req: Request, res: Response, next: NextFunction) {
	try {
		const parsed = createMessageDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const { senderId, receiverId, content } = parsed.data;

		const [sender, receiver] = await Promise.all([
			findUserById(senderId),
			findUserById(receiverId),
		]);

		if (!sender) throw new NotFoundError("Sender");
		if (!receiver) throw new NotFoundError("Receiver");

		const message = await createMessage({ content, senderId, receiverId });
		res.status(201).json(message);
	} catch (err) {
		next(err);
	}
}

export async function update(req: Request, res: Response, next: NextFunction) {
	try {
		const id = Number(req.params.id);
		const parsed = updateMessageDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const existing = await findMessageById(id);
		if (!existing) throw new NotFoundError("Message");

		const message = await updateMessage(id, parsed.data.content);
		res.json(message);
	} catch (err) {
		next(err);
	}
}

export async function deleteMsg(req: Request, res: Response, next: NextFunction) {
	try {
		const id = Number(req.params.id);
		const existing = await findMessageById(id);
		if (!existing) throw new NotFoundError("Message");

		await deleteMessage(id);
		res.status(204).send();
	} catch (err) {
		next(err);
	}
}
