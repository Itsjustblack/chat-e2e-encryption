import type { UserDto } from "../dto/user.dto.js";
import { comparePassword, hashPassword } from "../lib/bcrypt.js";
import { ConflictError, UnauthorizedError } from "../lib/errors.js";
import { signJwtToken } from "../lib/jwt.js";
import { createUser, findUserByUsernameWithPassword } from "./user.service.js";

export async function registerUser(data: UserDto) {
	const existing = await findUserByUsernameWithPassword(data.username);
	if (existing) throw new ConflictError("Username already taken");

	const hashedPassword = await hashPassword(data.password);
	return createUser({ ...data, password: hashedPassword });
}

export async function loginUser(data: UserDto) {
	const user = await findUserByUsernameWithPassword(data.username);
	if (!user) throw new UnauthorizedError("Invalid credentials");

	const isMatch = await comparePassword(data.password, user.password);
	if (!isMatch) throw new UnauthorizedError("Invalid credentials");

	const { password, ...safeUser } = user;

	const token = signJwtToken(
		{ id: user.id, username: user.username },
		{ expiresIn: "1h" },
	);

	return { ...safeUser, token };
}
