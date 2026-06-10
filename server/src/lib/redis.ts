import { Redis, type RedisOptions } from "ioredis";
import { env } from "../config/env.config.js";

const baseConfig: RedisOptions = {
	host: env.REDIS_HOST,
	port: env.REDIS_PORT,
	password: env.REDIS_PASSWORD,
};

export const REDIS_CONNECTION = new Redis(baseConfig);

export async function storeRedisItem(
	key: string,
	value: unknown,
	expiryInSeconds?: number,
): Promise<void> {
	const serialized = typeof value === "string" ? value : JSON.stringify(value);
	if (expiryInSeconds) {
		await REDIS_CONNECTION.set(key, serialized, "EX", expiryInSeconds);
	} else {
		await REDIS_CONNECTION.set(key, serialized);
	}
}

export async function getRedisitem<T>(key: string): Promise<T | null> {
	const data = await REDIS_CONNECTION.get(key);
	if (!data) return null;
	try {
		return JSON.parse(data) as T;
	} catch {
		return data as T;
	}
}

export async function deleteRedisItem(key: string): Promise<void> {
	await REDIS_CONNECTION.del(key);
}
