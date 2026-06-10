import { Router } from "express";
import {
	loginUserHandler,
	registerUserHandler,
} from "../controllers/auth.controller.js";

export const authRouter = Router();

authRouter.post("/signup", registerUserHandler);
authRouter.post("/login", loginUserHandler);
