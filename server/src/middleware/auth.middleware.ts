import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { UnauthorizedError } from "../lib/errors.js";
import { verifyJwtToken } from "../lib/jwt.js";

const BEARER_PREFIX = "Bearer ";

export function authMiddleware(
	req: Request,
	_res: Response,
	next: NextFunction,
) {
	const authHeader = req.get("authorization");

	if (!authHeader?.startsWith(BEARER_PREFIX)) {
		return next(new UnauthorizedError("No token provided"));
	}

	const token = authHeader.slice(BEARER_PREFIX.length);

	try {
		req.user = verifyJwtToken(token);
		next();
	} catch (error) {
		const message =
			error instanceof jwt.TokenExpiredError
				? "Token expired"
				: "Invalid token";
		next(new UnauthorizedError(message));
	}
}
