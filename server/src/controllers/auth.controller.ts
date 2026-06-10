import type { NextFunction, Request, Response } from "express";
import { createUserDto } from "../dto/user.dto.js";
import { ValidationError } from "../lib/errors.js";
import { loginUser, registerUser } from "../services/auth.service.js";

export async function registerUserHandler(req: Request, res: Response, next: NextFunction) {
	try {
		const parsed = createUserDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const user = await registerUser(parsed.data);
		res.json(user);
	} catch (err) {
		next(err);
	}
}

export async function loginUserHandler(req: Request, res: Response, next: NextFunction) {
	try {
		const parsed = createUserDto.safeParse(req.body);
		if (!parsed.success) throw new ValidationError(parsed.error);

		const user = await loginUser(parsed.data);
		res.json(user);
	} catch (err) {
		next(err);
	}
}
