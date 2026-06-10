export interface User {
	id: number;
	username: string;
	createdAt: string;
}

export interface AuthUser {
	id: number;
	username: string;
	createdAt: string;
	token: string;
}

export interface Message {
	id: number;
	content: string;
	senderId: number;
	receiverId: number;
	createdAt: string;
	sender: { id: number; username: string };
	receiver: { id: number; username: string };
}

export type Page = "signup" | "login" | "chat";
