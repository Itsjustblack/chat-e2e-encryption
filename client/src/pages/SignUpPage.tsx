import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { login, signUp } from "@/lib/api";
import type { AuthUser, Page } from "@/types";
import { MessageCircle, Loader2, AlertCircle } from "lucide-react";

interface Props {
	onSuccess: (user: AuthUser) => void;
	navigate: (page: Page) => void;
}

function getErrorMessage(err: unknown, fallback: string): string {
	return (
		(
			err as {
				response?: { data?: { message?: string } };
				message?: string;
			}
		)?.response?.data?.message ?? fallback
	);
}

export default function SignUpPage({ onSuccess, navigate }: Props) {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");

	// Register, then auto-login to get the token.
	const signUpMutation = useMutation({
		mutationFn: async (data: { username: string; password: string }) => {
			await signUp(data);
			return login(data);
		},
		onSuccess,
	});

	const loading = signUpMutation.isPending;
	const error = signUpMutation.isError
		? getErrorMessage(signUpMutation.error, "Something went wrong. Please try again.")
		: null;

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!username.trim() || !password.trim()) return;
		signUpMutation.mutate({ username: username.trim(), password });
	}

	return (
		<div className="min-h-screen flex items-center justify-center bg-background p-4">
			<div className="w-full max-w-sm space-y-6">
				{/* Brand */}
				<div className="flex flex-col items-center gap-3">
					<div className="size-12 rounded-2xl bg-primary flex items-center justify-center shadow-lg">
						<MessageCircle className="size-6 text-primary-foreground" />
					</div>
					<div className="text-center">
						<h1 className="text-2xl font-semibold tracking-tight">
							Create an account
						</h1>
						<p className="text-sm text-muted-foreground mt-1">
							Start chatting with people today
						</p>
					</div>
				</div>

				<Card className="shadow-sm">
					<form onSubmit={handleSubmit}>
						<CardHeader className="pb-4">
							<CardTitle className="text-lg">Sign up</CardTitle>
							<CardDescription>
								Choose a username and password to get started
							</CardDescription>
						</CardHeader>

						<CardContent className="space-y-4">
							{error && (
								<div className="flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2.5 text-sm text-destructive">
									<AlertCircle className="size-4 shrink-0" />
									<span>{error}</span>
								</div>
							)}

							<div className="space-y-1.5">
								<label
									htmlFor="username"
									className="text-sm font-medium leading-none"
								>
									Username
								</label>
								<Input
									id="username"
									type="text"
									placeholder="Pick a username"
									value={username}
									onChange={(e) => setUsername(e.target.value)}
									autoComplete="username"
									disabled={loading}
									required
								/>
							</div>

							<div className="space-y-1.5">
								<label
									htmlFor="password"
									className="text-sm font-medium leading-none"
								>
									Password
								</label>
								<Input
									id="password"
									type="password"
									placeholder="At least 6 characters"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									autoComplete="new-password"
									disabled={loading}
									required
								/>
							</div>
						</CardContent>

						<CardFooter className="flex flex-col gap-3 pt-2">
							<Button type="submit" className="w-full" disabled={loading}>
								{loading ? (
									<>
										<Loader2 className="size-4 animate-spin" />
										Creating account…
									</>
								) : (
									"Create account"
								)}
							</Button>

							<p className="text-center text-sm text-muted-foreground">
								Already have an account?{" "}
								<button
									type="button"
									onClick={() => navigate("login")}
									className="font-medium text-foreground underline-offset-4 hover:underline"
								>
									Log in
								</button>
							</p>
						</CardFooter>
					</form>
				</Card>
			</div>
		</div>
	);
}
