interface BaseMessage {
	type: string;
}

// Client → Server

export type WsClientMessage =
	| (BaseMessage & { type: "message"; to: number; content: string })
	| (BaseMessage & { type: "typing"; to: number })
	| (BaseMessage & { type: "read_receipt"; to: number; messageId: string });

// Server → Client

export type WsServerMessage =
	| (BaseMessage & {
			type: "message";
			from: number;
			content: string;
			id: number;
			timestamp: number;
	  })
	| (BaseMessage & { type: "typing"; from: number })
	| (BaseMessage & { type: "read_receipt"; from: number; messageId: string })
	| (BaseMessage & { type: "sent"; messageId: number; timestamp: number })
	| (BaseMessage & { type: "error"; code: string; message: string });
