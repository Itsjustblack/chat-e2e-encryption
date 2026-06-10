import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
	NODE_ENV: z
		.enum(["development", "production", "test"])
		.default("development"),
	PORT: z.coerce.number().int().positive().default(3000),
	DATABASE_URL: z.url(),
	REDIS_HOST: z.string().min(1),
	REDIS_PORT: z.coerce.number().int().positive(),
	REDIS_PASSWORD: z.string().min(1),
	JWT_SECRET: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
	console.error(
		"Invalid environment variables:\n",
		z.prettifyError(parsed.error),
	);
	process.exit(1);
}

export const env: Env = parsed.data!;
