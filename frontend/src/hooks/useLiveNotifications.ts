import { useEffect } from "react";
import { BACKEND_ORIGIN } from "@/api/client";
import { useAuthStore } from "@/features/auth/authStore";
import { useToastStore } from "@/hooks/useToast";
import { useUIStore } from "@/stores/uiStore";

export function useLiveNotifications(): void {
  const accessToken = useAuthStore((s) => s.accessToken);
  const addToast = useToastStore((s) => s.addToast);
  const { setWsStatus, setLiveSnapshot, addNotification } = useUIStore();

  useEffect(() => {
    if (!accessToken || typeof WebSocket === "undefined") {
      setWsStatus("disconnected");
      return;
    }

    let ws: WebSocket | null = null;
    let pingTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const wsBase = BACKEND_ORIGIN.replace(/^http/i, "ws");
    const wsUrl = `${wsBase}/api/v1/ws/notifications?token=${encodeURIComponent(
      accessToken
    )}`;

    const connect = () => {
      if (disposed) return;
      setWsStatus("connecting");
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (disposed) return;
        setWsStatus("connected");
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        if (event.data === "pong") return;
        try {
          const payload = JSON.parse(event.data as string) as {
            type: string;
            title: string;
            message: string;
            severity?: "info" | "success" | "warning" | "danger";
            timestamp?: string;
            data?: {
              pending_lab_orders?: number;
              low_stock_alerts?: number;
              active_admissions?: number;
            };
          };

          if (payload.type === "snapshot" && payload.data) {
            setLiveSnapshot({
              pending_lab_orders: payload.data.pending_lab_orders ?? 0,
              low_stock_alerts: payload.data.low_stock_alerts ?? 0,
              active_admissions: payload.data.active_admissions ?? 0,
            });
            return;
          }

          addNotification({
            type: payload.type,
            title: payload.title,
            message: payload.message,
            severity: payload.severity ?? "info",
            timestamp: payload.timestamp ?? new Date().toISOString(),
          });

          const toastVariant =
            payload.severity === "danger"
              ? "error"
              : payload.severity === "success"
              ? "success"
              : "info";
          addToast(toastVariant, `${payload.title}: ${payload.message}`);
        } catch {
          // Ignore malformed socket frames
        }
      };

      ws.onclose = () => {
        if (pingTimer !== null) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        setWsStatus("disconnected");
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (pingTimer !== null) window.clearInterval(pingTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [accessToken, addNotification, addToast, setLiveSnapshot, setWsStatus]);
}
