import { apiClient } from "@/api/client";
import type { HealthResponse, ReadinessResponse } from "@/types/api";

export async function fetchLiveness(): Promise<HealthResponse> {
  const { data } = await apiClient.get<HealthResponse>("/health");
  return data;
}

export async function fetchReadiness(): Promise<ReadinessResponse> {
  const { data } = await apiClient.get<ReadinessResponse>("/health/ready");
  return data;
}
