import type { NextFunction, Request, Response } from "express";
import { AppError, ValidationError } from "../lib/errors.js";

export function errorHandler(
	err: unknown,
	req: Request,
	res: Response,
	_next: NextFunction,
) {
	if (err instanceof ValidationError) {
		res.status(err.statusCode).json({
			error: err.message,
			fields: err.fields,
			...(err.formErrors.length > 0 && { formErrors: err.formErrors }),
		});
		return;
	}

	if (err instanceof AppError) {
		res.status(err.statusCode).json({ error: err.message });
		return;
	}

	req.log.error(err);
	res.status(500).json({ error: "Internal server error" });
}
