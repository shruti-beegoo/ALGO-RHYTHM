import { useEffect, useRef, useState } from "react";
import type { Plan } from "./types";
import { api, type Health, type ServerPlan, ApiError } from "./api";
export function useWorkspace(initial: Plan, onPlan: (plan: Plan) => void) {
  const [server, setServer] = useState<ServerPlan | null>(null),
    [token, setToken] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null),
    [status, setStatus] = useState<
      "connecting" | "ready" | "saving" | "offline"
    >("connecting"),
    [error, setError] = useState("");
  const current = useRef<ServerPlan | null>(null),
    boot = useRef<Promise<{
      state: ServerPlan;
      token: string;
      health: Health;
    }> | null>(null);
  const apply = (state: ServerPlan) => {
    current.current = state;
    setServer(state);
    onPlan(state.plan);
    setStatus("ready");
    setError("");
  };
  const bootstrap = async () => {
    const health = await api<Health>("/health");
    let token: string | null = null;
    try {
      token =
        localStorage.getItem("trustline-workspace-token") ??
        sessionStorage.getItem("trustline-workspace-token");
    } catch {}
    let state: ServerPlan;
    if (token) state = await api<ServerPlan>("/workspace", token);
    else {
      const created = await api<ServerPlan & { token: string }>(
        "/workspaces",
        null,
        { plan: initial },
      );
      token = created.token;
      state = created;
      try {
        sessionStorage.setItem("trustline-workspace-token", token);
      } catch {
        /* Workspace survives for this session only. */
      }
    }
    return { state, token, health };
  };
  useEffect(() => {
    let live = true;
    boot.current ??= bootstrap();
    boot.current
      .then((r) => {
        if (live) {
          setToken(r.token);
          setHealth(r.health);
          apply(r.state);
        }
      })
      .catch((e) => {
        if (live) {
          setError(e.message);
          setStatus("offline");
        }
      });
    return () => {
      live = false;
    };
  }, []);
  const reconnect = async () => {
    setStatus("connecting");
    try {
      const r = await bootstrap();
      setToken(r.token);
      setHealth(r.health);
      apply(r.state);
    } catch (e) {
      setError((e as Error).message);
      setStatus("offline");
    }
  };
  const save = async (plan: Plan, reason = "Plan edited") => {
    if (!token || !current.current) {
      onPlan(plan);
      return;
    }
    const before = current.current;
    setStatus("saving");
    onPlan(plan);
    try {
      apply(
        await api<ServerPlan>(
          "/workspace",
          token,
          { plan, version: before.version, reason },
          "PUT",
        ),
      );
    } catch (e) {
      onPlan(before.plan);
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 409) {
        try {
          const fresh = await api<ServerPlan>("/workspace", token);
          current.current = fresh;
          setServer(fresh);
          onPlan(fresh.plan);
        } catch {}
      }
      setStatus(e instanceof ApiError && e.status === 0 ? "offline" : "ready");
    }
  };
  const autoBalance = async () => {
    if (!token || !current.current) return null;
    const before = current.current;
    setStatus("saving");
    try {
      const balanced = await api<ServerPlan>("/goals/auto-balance", token, {
        version: before.version,
      });
      apply(balanced);
      return balanced;
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 409) {
        try {
          apply(await api<ServerPlan>("/workspace", token));
        } catch {}
      } else {
        setStatus(
          e instanceof ApiError && e.status === 0 ? "offline" : "ready",
        );
      }
      return null;
    }
  };
  return {
    server,
    token,
    health,
    status,
    error,
    save,
    autoBalance,
    reconnect,
    accept: apply,
  };
}
export type WorkspaceConnection = ReturnType<typeof useWorkspace>;
