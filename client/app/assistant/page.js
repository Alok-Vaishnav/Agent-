"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthFrame } from "../../components/Assistant.js";
import { useAuth } from "../../components/AuthProvider.js";

export default function AssistantPage() {
  const router = useRouter();
  const { user, status } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (status === "ready" && !user) router.replace("/login");
    if (status === "ready" && user) setChecking(false);
  }, [router, status, user]);

  if (status === "loading" || checking)
    return (
      <main className="routeLoading">
        <span className="routeSpinner" aria-hidden="true" /> Checking your session…
      </main>
    );
  if (!user)
    return (
      <main className="routeLoading">
        <span className="routeSpinner" aria-hidden="true" /> Redirecting to sign in…
      </main>
    );
  return <AuthFrame />;
}
