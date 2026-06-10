import { useEffect, useState } from "react";
import { api, removeAuthToken, setAuthToken } from "@/lib/api";
import type { AuthUser, Page } from "@/types";
import SignUpPage from "@/pages/SignUpPage";
import LoginPage from "@/pages/LoginPage";
import ChatPage from "@/pages/ChatPage";

const STORAGE_KEY = "chat_auth_user";

function loadPersistedUser(): AuthUser | null {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		return JSON.parse(raw) as AuthUser;
	} catch {
		return null;
	}
}

export default function App() {
	// Lazy initializers run once — no effect needed, no cascading renders.
	const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
		const saved = loadPersistedUser();
		if (saved) setAuthToken(saved.token);
		return saved;
	});
	const [page, setPage] = useState<Page>(() =>
		loadPersistedUser() ? "chat" : "login",
	);

	function handleAuthSuccess(user: AuthUser) {
		setCurrentUser(user);
		setAuthToken(user.token);
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user));
		setPage("chat");
	}

	function handleLogout() {
		setCurrentUser(null);
		removeAuthToken();
		sessionStorage.removeItem(STORAGE_KEY);
		setPage("login");
	}

	// Redirect to login whenever a request fails auth (e.g. expired token).
	useEffect(() => {
		const interceptor = api.interceptors.response.use(
			(response) => response,
			(error) => {
				if (error.response?.status === 401) {
					handleLogout();
				}
				return Promise.reject(error);
			},
		);
		return () => api.interceptors.response.eject(interceptor);
	}, []);

	if (page === "signup") {
		return (
			<SignUpPage
				onSuccess={handleAuthSuccess}
				navigate={setPage}
			/>
		);
	}

	if (page === "login") {
		return (
			<LoginPage
				onSuccess={handleAuthSuccess}
				navigate={setPage}
			/>
		);
	}

	// chat page — only reachable once authenticated
	if (page === "chat" && currentUser) {
		return <ChatPage currentUser={currentUser} onLogout={handleLogout} />;
	}

	// Fallback (shouldn't normally happen)
	return (
		<LoginPage
			onSuccess={handleAuthSuccess}
			navigate={setPage}
		/>
	);
}
