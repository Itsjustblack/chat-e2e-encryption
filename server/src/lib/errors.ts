import type { ZodError } from "zod";
import { z } from "zod";

export class AppError extends Error {
	constructor(
		public readonly statusCode: number,
		message: string,
	) {
		super(message);
		this.name = this.constructor.name;
	}
}

export class ValidationError extends AppError {
	public readonly fields: ReturnType<ZodError["flatten"]>["fieldErrors"];
	public readonly formErrors: string[];

	constructor(zodError: ZodError) {
		const flat = z.flattenError(zodError);
		super(400, "Validation failed");
		this.fields = flat.fieldErrors;
		this.formErrors = flat.formErrors;
	}
}

export class NotFoundError extends AppError {
	constructor(resource: string) {
		super(404, `${resource} not found`);
	}
}

export class ConflictError extends AppError {
	constructor(message: string) {
		super(409, message);
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = "Unauthorized") {
		super(401, message);
	}
}
