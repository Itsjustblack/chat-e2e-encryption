import type { IncomingMessage } from "http";
import { URL } from "url";
import { WebSocket, WebSocketServer, type ServerOptions } from "ws";
import type { WsClientMessage, WsServerMessage } from "../types/ws.js";
import { verifyJwtToken, type JWTPayload } from "./jwt.js";
import { createMessage } from "../services/message.service.js";

export class WebSocketManager {
	wss: WebSocketServer;
	private clients: Map<number, WebSocket>;

	constructor(options: ServerOptions) {
		this.wss = new WebSocketServer(options);
		this.clients = new Map();

		this.wss.on("connection", (socket: WebSocket, request: IncomingMessage) => {
			const url = new URL(request.url!, `http://${request.headers.host}`);
			const token = url.searchParams.get("token");

			if (!token) {
				socket.close(1008, "No token provided");
				return;
			}

			let user: JWTPayload;
			try {
				user = verifyJwtToken(token);
			} catch {
				socket.close(1008, "Invalid token");
				return;
			}

			this.clients.get(user.id)?.close(1000, "Replaced by new connection");
			this.clients.set(user.id, socket);

			socket.on("message", async (message: string) => {
				try {
					const data = JSON.parse(message) as WsClientMessage;
					// Recipient may be offline — that's fine. Messages are always
					// persisted; live delivery and ephemeral events are best-effort.
					const recipient = this.clients.get(data.to);

					switch (data.type) {
						case "message": {
							await this.sendMessage(socket, user, data, recipient);
							break;
						}
						case "typing": {
							if (recipient?.readyState === WebSocket.OPEN) {
								this.updateClient(recipient, { type: "typing", from: user.id });
							}
							break;
						}
						case "read_receipt": {
							if (recipient?.readyState === WebSocket.OPEN) {
								this.updateClient(recipient, {
									type: "read_receipt",
									from: user.id,
									messageId: data.messageId,
								});
							}
							break;
						}
					}
				} catch (error) {
					this.handleError(socket, error);
				}
			});

			socket.on("close", () => {
				// Only evict if we're still the registered socket. A stale socket's
				// delayed close must not delete a newer connection for the same user.
				if (this.clients.get(user.id) === socket) {
					this.clients.delete(user.id);
				}
			});
		});
	}

	// Notifies the sender that their message was persisted.
	// Extend this with more client state updates (e.g. read receipts) as needed.
	private updateClient<T extends WsServerMessage>(
		socket: WebSocket,
		message: T,
	): void {
		socket.send(JSON.stringify(message));
	}

	// Persists the message then fans it out: ack to sender, delivery to recipient.
	private async sendMessage(
		socket: WebSocket,
		sender: JWTPayload,
		data: Extract<WsClientMessage, { type: "message" }>,
		recipient: WebSocket | undefined,
	): Promise<void> {
		if (data.to === sender.id) {
			socket.send(
				JSON.stringify({
					type: "error",
					code: "CANNOT_MESSAGE_SELF",
					message: "You cannot send a message to yourself",
				} satisfies WsServerMessage),
			);
			return;
		}

		const newMessage = await createMessage({
			content: data.content,
			senderId: sender.id,
			receiverId: data.to,
		});

		const timestamp = newMessage.createdAt.getTime();

		this.updateClient(socket, {
			type: "sent",
			messageId: newMessage.id,
			timestamp,
		});

		if (recipient?.readyState === WebSocket.OPEN) {
			recipient.send(
				JSON.stringify({
					type: "message",
					from: sender.id,
					content: data.content,
					id: newMessage.id,
					timestamp,
				} satisfies WsServerMessage),
			);
		}
	}

	// Maps a caught error to the appropriate WsServerMessage error code.
	private handleError(socket: WebSocket, error: unknown): void {
		console.error("[ws] message handler error:", error);

		let code = "INTERNAL_ERROR";
		let message = "An unexpected error occurred";

		if (error instanceof SyntaxError) {
			code = "INVALID_JSON";
			message = "Message is not valid JSON";
		} else if (error instanceof TypeError) {
			code = "INVALID_MESSAGE";
			message = "Message has an unexpected shape";
		} else if (
			error != null &&
			typeof error === "object" &&
			"code" in error &&
			typeof (error as { code: unknown }).code === "string" &&
			(error as { code: string }).code.startsWith("P")
		) {
			// Prisma error codes all start with "P"
			code = "DATABASE_ERROR";
			message = "Failed to persist message";
		}

		socket.send(
			JSON.stringify({
				type: "error",
				code,
				message,
			} satisfies WsServerMessage),
		);
	}

	close(): Promise<void> {
		return new Promise((resolve, reject) => {
			for (const socket of this.clients.values()) {
				socket.close(1001, "Server shutting down");
			}
			this.clients.clear();

			this.wss.close((err) => {
				if (err) reject(err);
				else resolve();
			});
		});
	}
}
