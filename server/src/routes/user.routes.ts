import { Router } from "express";
import {
	create,
	deleteUserHandler,
	getAll,
	getById,
	update,
} from "../controllers/user.controller.js";

export const userRouter = Router();

userRouter.get("/", getAll);
userRouter.get("/:id", getById);
userRouter.post("/", create);
userRouter.put("/:id", update);
userRouter.delete("/:id", deleteUserHandler);
