import { Router } from "express";
import { getAll, getById, create, update, deleteMsg } from "../controllers/message.controller.js";

export const messageRouter = Router();

messageRouter.get("/", getAll);
messageRouter.get("/:id", getById);
messageRouter.post("/", create);
messageRouter.put("/:id", update);
messageRouter.delete("/:id", deleteMsg);
