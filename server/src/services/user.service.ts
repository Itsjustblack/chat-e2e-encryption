import type { UpdateUserDto, UserDto } from "../dto/user.dto.js";
import { db } from "../lib/db.js";

const select = { id: true, username: true, createdAt: true };

export function createUser(data: UserDto) {
	return db.user.create({ data, select });
}

export function findAllUsers() {
	return db.user.findMany({ select });
}

export function findUserById(id: number) {
	return db.user.findUnique({ where: { id }, select });
}

export function findUserByUsernameWithPassword(username: string) {
	return db.user.findUnique({
		where: { username },
		select: { ...select, password: true },
	});
}

export function updateUser(id: number, data: UpdateUserDto) {
	const clean: { username?: string; password?: string } = {};

	if (data.username !== undefined) clean.username = data.username;
	if (data.password !== undefined) clean.password = data.password;

	return db.user.update({ where: { id }, data: clean, select });
}

export function deleteUser(id: number) {
	return db.user.delete({ where: { id } });
}
