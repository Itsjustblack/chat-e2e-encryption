import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getMessages, getUsers, queryKeys, WS_URL } from "@/lib/api";
import type { AuthUser, Message, User } from "@/types";
import { LogOut, MessageCircle, Send, Loader2, WifiOff } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type WsIncoming =
	| {
			type: "message";
			from: number;
			content: string;
			id: number;
			timestamp: number;
	  }
	| { type: "sent"; messageId: number; timestamp: number }
	| { type: "typing"; from: number }
	| { type: "read_receipt"; from: number; messageId: string }
	| { type: "error"; code: string; message: string };

interface Props {
	currentUser: AuthUser;
	onLogout: () => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string) {
	return name.slice(0, 2).toUpperCase();
}

function formatTime(dateStr: string | number) {
	const d = new Date(dateStr);
	return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateHeader(dateStr: string | number) {
	const d = new Date(dateStr);
	const today = new Date();
	const yesterday = new Date(today);
	yesterday.setDate(today.getDate() - 1);

	if (d.toDateString() === today.toDateString()) return "Today";
	if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
	return d.toLocaleDateString([], {
		month: "long",
		day: "numeric",
		year: "numeric",
	});
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ChatPage({ currentUser, onLogout }: Props) {
	const queryClient = useQueryClient();

	const [selectedUser, setSelectedUser] = useState<User | null>(null);
	const [draft, setDraft] = useState("");
	const [wsConnected, setWsConnected] = useState(false);
	const [typingFrom, setTypingFrom] = useState<Set<number>>(new Set());

	const wsRef = useRef<WebSocket | null>(null);
	const typingTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(
		new Map(),
	);
	const messagesEndRef = useRef<HTMLDivElement | null>(null);
	const inputRef = useRef<HTMLInputElement | null>(null);
	// Timestamp of the last typing frame sent, used to throttle keystroke events
	const lastTypingSent = useRef(0);
	// Resolvers for in-flight WS message sends, settled FIFO by "sent"/"error" acks
	const pendingAcks = useRef<
		{
			resolve: (ack: { messageId: number; timestamp: number }) => void;
			reject: (err: Error) => void;
		}[]
	>([]);

	// ── Load users ──────────────────────────────────────────────────────────
	const { data: users, isPending: isUsersPending } = useQuery({
		queryKey: queryKeys.users,
		queryFn: getUsers,
		initialData: [],
		initialDataUpdatedAt: 0, // treat seed as stale so it refetches on mount
		select: (data) => data.filter((u) => u.id !== currentUser.id),
	});

	// ── Load all messages ───────────────────────────────────────────────────
	const { data: messages, isPending: isMessagesPending } = useQuery({
		queryKey: queryKeys.messages,
		queryFn: getMessages,
		initialData: [],
		initialDataUpdatedAt: 0, // treat seed as stale so it refetches on mount
	});

	// ── Scroll to bottom whenever conversation changes ──────────────────────
	useEffect(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messages, selectedUser, typingFrom]);

	// ── Focus input when a user is selected ────────────────────────────────
	useEffect(() => {
		if (selectedUser) inputRef.current?.focus();
	}, [selectedUser]);

	// ── WebSocket ───────────────────────────────────────────────────────────
	useEffect(() => {
		let intentionallyClosed = false;
		let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
		let reconnectDelay = 1000; // backoff: 1s → 2s → 4s … capped at 10s
		const timers = typingTimers.current;

		const connect = () => {
			const ws = new WebSocket(`${WS_URL}?token=${currentUser.token}`);
			wsRef.current = ws;

			ws.onopen = () => {
				setWsConnected(true);
				reconnectDelay = 1000; // reset backoff on a healthy connection
			};

			ws.onclose = () => {
				setWsConnected(false);
				if (intentionallyClosed) return;
				// Unexpected drop — retry with capped exponential backoff
				reconnectTimer = setTimeout(connect, reconnectDelay);
				reconnectDelay = Math.min(reconnectDelay * 2, 10000);
			};

			ws.onmessage = (event: MessageEvent<string>) => {
				try {
					const data = JSON.parse(event.data) as WsIncoming;

					switch (data.type) {
						case "message": {
							// Resolve the sender's username from the cached users list
							const senderName =
								queryClient
									.getQueryData<User[]>(queryKeys.users)
									?.find((u) => u.id === data.from)?.username ?? "";
							// Build a synthetic Message from the incoming WS payload
							const incoming: Message = {
								id: data.id,
								content: data.content,
								senderId: data.from,
								receiverId: currentUser.id,
								createdAt: new Date(data.timestamp).toISOString(),
								sender: { id: data.from, username: senderName },
								receiver: { id: currentUser.id, username: currentUser.username },
							};
							queryClient.setQueryData<Message[]>(queryKeys.messages, (prev) => {
								const list = prev ?? [];
								// Avoid duplicates
								if (list.some((m) => m.id === data.id)) return list;
								return [...list, incoming];
							});
							// Dismiss typing indicator from this user
							setTypingFrom((prev) => {
								const next = new Set(prev);
								next.delete(data.from);
								return next;
							});
							break;
						}

						case "typing": {
							setTypingFrom((prev) => new Set(prev).add(data.from));
							// Auto-clear after 3 s
							const existing = typingTimers.current.get(data.from);
							if (existing) clearTimeout(existing);
							const timer = setTimeout(() => {
								setTypingFrom((prev) => {
									const next = new Set(prev);
									next.delete(data.from);
									return next;
								});
							}, 3000);
							typingTimers.current.set(data.from, timer);
							break;
						}

						case "sent": {
							pendingAcks.current.shift()?.resolve({
								messageId: data.messageId,
								timestamp: data.timestamp,
							});
							break;
						}

						case "error": {
							pendingAcks.current.shift()?.reject(new Error(data.message));
							break;
						}

						default:
							break;
					}
				} catch {
					// ignore parse errors
				}
			};
		};

		connect();

		return () => {
			intentionallyClosed = true;
			if (reconnectTimer) clearTimeout(reconnectTimer);
			wsRef.current?.close();
			for (const t of timers.values()) clearTimeout(t);
			// Fail any sends still awaiting an ack so their mutations don't hang
			for (const p of pendingAcks.current) p.reject(new Error("Connection closed"));
			pendingAcks.current = [];
		};
	}, [currentUser.token, currentUser.id, currentUser.username, queryClient]);

	// ── Send typing event via WS (throttled to one frame per 2s) ─────────────
	function sendTyping() {
		if (!selectedUser || wsRef.current?.readyState !== WebSocket.OPEN) return;
		const now = Date.now();
		if (now - lastTypingSent.current < 2000) return;
		lastTypingSent.current = now;
		wsRef.current.send(JSON.stringify({ type: "typing", to: selectedUser.id }));
	}

	// ── Send message via WS (wrapped in a mutation, settled by the ack) ──────
	const sendMessageMutation = useMutation({
		mutationFn: (vars: { content: string; to: number }) =>
			new Promise<{ messageId: number; timestamp: number }>(
				(resolve, reject) => {
					if (wsRef.current?.readyState !== WebSocket.OPEN) {
						reject(new Error("Not connected"));
						return;
					}
					pendingAcks.current.push({ resolve, reject });
					wsRef.current.send(
						JSON.stringify({
							type: "message",
							to: vars.to,
							content: vars.content,
						}),
					);
				},
			),

		// Optimistically append our own message before the ack arrives
		onMutate: async (vars) => {
			await queryClient.cancelQueries({ queryKey: queryKeys.messages });
			const previous = queryClient.getQueryData<Message[]>(queryKeys.messages);

			const tempId = Date.now();
			const optimistic: Message = {
				id: tempId, // temporary id, reconciled to the real id on ack
				content: vars.content,
				senderId: currentUser.id,
				receiverId: vars.to,
				createdAt: new Date().toISOString(),
				sender: { id: currentUser.id, username: currentUser.username },
				receiver: { id: vars.to, username: selectedUser?.username ?? "" },
			};
			queryClient.setQueryData<Message[]>(queryKeys.messages, (prev) => [
				...(prev ?? []),
				optimistic,
			]);
			return { previous, tempId };
		},

		// Swap the temp id for the real server id from the ack
		onSuccess: (ack, _vars, context) => {
			queryClient.setQueryData<Message[]>(queryKeys.messages, (prev) =>
				(prev ?? []).map((m) =>
					m.id === context?.tempId
						? {
								...m,
								id: ack.messageId,
								createdAt: new Date(ack.timestamp).toISOString(),
							}
						: m,
				),
			);
		},

		// Roll back the optimistic message on failure
		onError: (_err, _vars, context) => {
			if (context?.previous) {
				queryClient.setQueryData(queryKeys.messages, context.previous);
			}
		},
	});

	function sendMessage(e: React.FormEvent) {
		e.preventDefault();
		const content = draft.trim();
		if (!content || !selectedUser) return;
		sendMessageMutation.mutate({ content, to: selectedUser.id });
		setDraft("");
	}

	// ── Derive conversation messages ─────────────────────────────────────────

	const conversation = selectedUser
		? messages
				.filter(
					(m) =>
						(m.senderId === currentUser.id &&
							m.receiverId === selectedUser.id) ||
						(m.senderId === selectedUser.id &&
							m.receiverId === currentUser.id),
				)
				.sort(
					(a, b) =>
						new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
				)
		: [];

	// Group messages by date
	const grouped: { date: string; msgs: Message[] }[] = [];
	for (const msg of conversation) {
		const label = formatDateHeader(msg.createdAt);
		const last = grouped[grouped.length - 1];
		if (last && last.date === label) {
			last.msgs.push(msg);
		} else {
			grouped.push({ date: label, msgs: [msg] });
		}
	}

	// Latest message per counterpart, computed in a single pass over all messages
	const lastMessageByUser = new Map<number, Message>();
	for (const m of messages) {
		const other = m.senderId === currentUser.id ? m.receiverId : m.senderId;
		const current = lastMessageByUser.get(other);
		if (
			!current ||
			new Date(m.createdAt).getTime() > new Date(current.createdAt).getTime()
		) {
			lastMessageByUser.set(other, m);
		}
	}

	const isTyping = selectedUser ? typingFrom.has(selectedUser.id) : false;

	// ── Render ───────────────────────────────────────────────────────────────

	return (
		<div className="flex h-screen bg-background overflow-hidden">
			{/* ── Sidebar ────────────────────────────────────────────────────── */}
			<aside className="flex flex-col w-72 shrink-0 border-r border-border bg-card">
				{/* App header */}
				<div className="flex items-center gap-3 px-4 h-14 border-b border-border">
					<div className="size-7 rounded-lg bg-primary flex items-center justify-center">
						<MessageCircle className="size-4 text-primary-foreground" />
					</div>
					<span className="font-semibold text-sm">Chats</span>
					{!wsConnected && (
						<WifiOff className="size-4 text-muted-foreground ml-auto" />
					)}
				</div>

				{/* Current user chip */}
				<div className="flex items-center gap-2.5 px-4 py-3 border-b border-border bg-muted/40">
					<Avatar className="size-8">
						<AvatarFallback className="text-xs bg-primary text-primary-foreground">
							{initials(currentUser.username)}
						</AvatarFallback>
					</Avatar>
					<div className="flex-1 min-w-0">
						<p className="text-sm font-medium truncate">
							{currentUser.username}
						</p>
						<p className="text-xs text-muted-foreground">You</p>
					</div>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={onLogout}
						title="Log out"
						className="shrink-0 text-muted-foreground hover:text-destructive"
					>
						<LogOut className="size-4" />
					</Button>
				</div>

				{/* Users list */}
				<ScrollArea className="flex-1">
					{isUsersPending ? (
						<div className="flex items-center justify-center py-12 text-muted-foreground">
							<Loader2 className="size-5 animate-spin" />
						</div>
					) : users.length === 0 ? (
						<div className="px-4 py-8 text-center text-sm text-muted-foreground">
							No other users yet
						</div>
					) : (
						<div className="py-1">
							{users.map((user) => {
								const last = lastMessageByUser.get(user.id) ?? null;
								const isSelected = selectedUser?.id === user.id;
								const isTypingIndicator = typingFrom.has(user.id);

								return (
									<button
										key={user.id}
										type="button"
										onClick={() => setSelectedUser(user)}
										className={[
											"w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
											"hover:bg-muted/60",
											isSelected ? "bg-muted border-r-2 border-primary" : "",
										].join(" ")}
									>
										<div className="relative shrink-0">
											<Avatar className="size-9">
												<AvatarFallback
													className={
														isSelected
															? "bg-primary text-primary-foreground text-xs"
															: "bg-secondary text-secondary-foreground text-xs"
													}
												>
													{initials(user.username)}
												</AvatarFallback>
											</Avatar>
										</div>

										<div className="flex-1 min-w-0">
											<div className="flex items-center justify-between gap-1">
												<p className="text-sm font-medium truncate">
													{user.username}
												</p>
												{last && (
													<span className="text-[10px] text-muted-foreground shrink-0">
														{formatTime(last.createdAt)}
													</span>
												)}
											</div>
											<p className="text-xs text-muted-foreground truncate mt-0.5">
												{isTypingIndicator ? (
													<span className="text-primary italic">typing…</span>
												) : last ? (
													<>
														{last.senderId === currentUser.id ? "You: " : ""}
														{last.content}
													</>
												) : (
													"No messages yet"
												)}
											</p>
										</div>
									</button>
								);
							})}
						</div>
					)}
				</ScrollArea>
			</aside>

			{/* ── Conversation panel ──────────────────────────────────────────── */}
			<main className="flex flex-col flex-1 min-w-0">
				{selectedUser ? (
					<>
						{/* Conversation header */}
						<div className="flex items-center gap-3 px-5 h-14 border-b border-border bg-card shrink-0">
							<Avatar className="size-8">
								<AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
									{initials(selectedUser.username)}
								</AvatarFallback>
							</Avatar>
							<div>
								<p className="text-sm font-semibold leading-none">
									{selectedUser.username}
								</p>
								{isTyping && (
									<p className="text-xs text-primary mt-0.5 italic">typing…</p>
								)}
							</div>
						</div>

						{/* Messages area */}
						<ScrollArea className="flex-1 px-5 py-4">
							{isMessagesPending ? (
								<div className="flex items-center justify-center h-full text-muted-foreground">
									<Loader2 className="size-5 animate-spin" />
								</div>
							) : conversation.length === 0 ? (
								<div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground select-none">
									<div className="size-12 rounded-full bg-muted flex items-center justify-center">
										<MessageCircle className="size-6" />
									</div>
									<p className="text-sm">No messages yet</p>
									<p className="text-xs">Say hi to {selectedUser.username}!</p>
								</div>
							) : (
								<div className="space-y-6">
									{grouped.map(({ date, msgs }) => (
										<div
											key={date}
											className="space-y-1"
										>
											{/* Date separator */}
											<div className="flex items-center gap-3 py-1">
												<Separator className="flex-1" />
												<span className="text-[11px] font-medium text-muted-foreground px-1 shrink-0">
													{date}
												</span>
												<Separator className="flex-1" />
											</div>

											{/* Messages in this date group */}
											<div className="space-y-1">
												{msgs.map((msg, idx) => {
													const isMine = msg.senderId === currentUser.id;
													const isConsecutive =
														idx > 0 && msgs[idx - 1].senderId === msg.senderId;

													return (
														<div
															key={msg.id}
															className={[
																"flex",
																isMine ? "justify-end" : "justify-start",
																isConsecutive ? "mt-0.5" : "mt-3",
															].join(" ")}
														>
															<div
																className={[
																	"max-w-[70%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed",
																	isMine
																		? "bg-primary text-primary-foreground rounded-br-sm"
																		: "bg-muted text-foreground rounded-bl-sm",
																].join(" ")}
															>
																<p className="break-words">{msg.content}</p>
																<p
																	className={[
																		"text-[10px] mt-1 select-none",
																		isMine
																			? "text-primary-foreground/60 text-right"
																			: "text-muted-foreground",
																	].join(" ")}
																>
																	{formatTime(msg.createdAt)}
																</p>
															</div>
														</div>
													);
												})}
											</div>
										</div>
									))}

									{/* Typing bubble */}
									{isTyping && (
										<div className="flex justify-start mt-2">
											<div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1">
												<span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:0ms]" />
												<span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:150ms]" />
												<span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:300ms]" />
											</div>
										</div>
									)}

									<div ref={messagesEndRef} />
								</div>
							)}
						</ScrollArea>

						{/* Message input */}
						<div className="shrink-0 border-t border-border bg-card px-5 py-3">
							<form
								onSubmit={sendMessage}
								className="flex items-center gap-2"
							>
								<Input
									ref={inputRef}
									value={draft}
									onChange={(e) => {
										setDraft(e.target.value);
										sendTyping();
									}}
									placeholder={`Message ${selectedUser.username}…`}
									className="flex-1 bg-muted/40 border-border focus-visible:bg-background"
									autoComplete="off"
									disabled={!wsConnected}
								/>
								<Button
									type="submit"
									size="icon"
									disabled={
										!draft.trim() ||
										!wsConnected ||
										sendMessageMutation.isPending
									}
									title="Send message"
								>
									{sendMessageMutation.isPending ? (
										<Loader2 className="size-4 animate-spin" />
									) : (
										<Send className="size-4" />
									)}
								</Button>
							</form>
							{!wsConnected && (
								<p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
									<WifiOff className="size-3" />
									Reconnecting…
								</p>
							)}
						</div>
					</>
				) : (
					/* Empty state */
					<div className="flex flex-col items-center justify-center flex-1 gap-4 text-muted-foreground select-none">
						<div className="size-16 rounded-full bg-muted flex items-center justify-center">
							<MessageCircle className="size-8" />
						</div>
						<div className="text-center space-y-1">
							<p className="text-base font-medium text-foreground">
								Your messages
							</p>
							<p className="text-sm">
								Select someone on the left to start a conversation
							</p>
						</div>
					</div>
				)}
			</main>
		</div>
	);
}
