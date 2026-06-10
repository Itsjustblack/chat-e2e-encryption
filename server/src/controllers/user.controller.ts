import type { NextFunction, Request, Response } from "express";
import { createUserDto, updateUserDto } from "../dto/user.dto.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import {
	createUser,
	deleteUser,
	findAllUsers,
	findUserById,
	updateUser,
} from "../services/user.service.js";

export async function create(req: Request, res: Response, next: NextFunction) {
	try {
		const parsed = createUserDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const user = await createUser(parsed.data);
		res.status(201).json(user);
	} catch (err) {
		next(err);
	}
}

export async function getAll(_req: Request, res: Response, next: NextFunction) {
	try {
		const users = await findAllUsers();
		res.json(users);
	} catch (err) {
		next(err);
	}
}

export async function getById(req: Request, res: Response, next: NextFunction) {
	try {
		const user = await findUserById(Number(req.params.id));
		if (!user) throw new NotFoundError("User");
		res.json(user);
	} catch (err) {
		next(err);
	}
}

export async function update(req: Request, res: Response, next: NextFunction) {
	try {
		const id = Number(req.params.id);
		const parsed = updateUserDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const existing = await findUserById(id);
		if (!existing) throw new NotFoundError("User");

		const user = await updateUser(id, parsed.data);
		res.json(user);
	} catch (err) {
		next(err);
	}
}

export async function deleteUserHandler(req: Request, res: Response, next: NextFunction) {
	try {
		const id = Number(req.params.id);
		const existing = await findUserById(id);
		if (!existing) throw new NotFoundError("User");

		await deleteUser(id);
		res.status(204).send();
	} catch (err) {
		next(err);
	}
}
