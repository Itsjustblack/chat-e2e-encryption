import axios from "axios";
import type { AuthUser, Message, User } from "../types";

export const BASE_URL = "http://localhost:3000";
export const WS_URL = "ws://localhost:3000";

export const api = axios.create({ baseURL: BASE_URL });

export function setAuthToken(token: string) {
	api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
}

export function removeAuthToken() {
	delete api.defaults.headers.common["Authorization"];
}

export const queryKeys = {
	users: ["users"] as const,
	messages: ["messages"] as const,
};

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function signUp(data: {
	username: string;
	password: string;
}): Promise<User> {
	const res = await api.post("/auth/signup", data);
	return res.data as User;
}

export async function login(data: {
	username: string;
	password: string;
}): Promise<AuthUser> {
	const res = await api.post("/auth/login", data);
	return res.data as AuthUser;
}

// ── Users ─────────────────────────────────────────────────────────────────────

export async function getUsers(): Promise<User[]> {
	const res = await api.get("/users/");
	return res.data;
}

// ── Messages ──────────────────────────────────────────────────────────────────

export async function getMessages(): Promise<Message[]> {
	const res = await api.get("/messages/");
	return res.data;
}

export async function sendMessageRest(data: {
	content: string;
	senderId: number;
	receiverId: number;
}): Promise<Message> {
	const res = await api.post("/messages/", data);
	return res.data as Message;
}
