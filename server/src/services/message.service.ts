import type { CreateMessageDto } from "../dto/message.dto.js";
import { db } from "../lib/db.js";

const include = {
	sender: { select: { id: true, username: true } },
	receiver: { select: { id: true, username: true } },
};

export function findAllMessages() {
	return db.message.findMany({ include });
}

export function findMessageById(id: number) {
	return db.message.findUnique({ where: { id }, include });
}

export function createMessage(data: CreateMessageDto) {
	return db.message.create({ data, include });
}

export function updateMessage(id: number, data: { content: string }) {
	return db.message.update({ where: { id }, data, include });
}

export function deleteMessage(id: number) {
	return db.message.delete({ where: { id } });
}
