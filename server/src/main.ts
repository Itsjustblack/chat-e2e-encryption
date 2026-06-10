import cors from "cors";
import type { Request, Response } from "express";
import express from "express";
import { createServer } from "http";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { WebSocketManager } from "./lib/socket.js";
import { authMiddleware } from "./middleware/auth.middleware.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { authRouter } from "./routes/auth.routes.js";
import { messageRouter } from "./routes/message.routes.js";
import { userRouter } from "./routes/user.routes.js";

const app = express();
const PORT = 3000;
app.use(pinoHttp({ logger }));
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
new WebSocketManager({
	server: httpServer,
	// verifyClient: ({ origin }) => allowedOrigins.includes(origin),
});

app.get("/", (req: Request, res: Response) => {
	res.send("Hello, TypeScript with Express!");
});

app.use("/auth", authRouter);
app.use("/users", authMiddleware, userRouter);
app.use("/messages", authMiddleware, messageRouter);

app.use(errorHandler);

httpServer.listen(PORT, () => {
	logger.info(`Server is running at http://localhost:${PORT}`);
});
