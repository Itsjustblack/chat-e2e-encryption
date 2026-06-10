import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.config.js";
import { storeRedisItem } from "./redis.js";

export interface JWTPayload {
	id: number;
	username: string;
}

export function signJwtToken(payload: JWTPayload, options: SignOptions) {
	const token = jwt.sign(payload, env.JWT_SECRET, options);

	storeRedisItem(`jwt:${payload.id}`, payload);

	return token;
}

export function verifyJwtToken(token: string): JWTPayload {
	return jwt.verify(token, env.JWT_SECRET) as JWTPayload;
}
