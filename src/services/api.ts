import type { FitnessGoalResult, FoodItem, FoodLogEntry, UserProfile } from "../types";

const API_BASE_URL = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL || "http://localhost:4000/api";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    ...init,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.message || "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function login(account: string, password: string): Promise<
  | { ok: true; user: { id: string; account: string }; isFirstLogin: boolean }
  | { ok: false; error: string }
> {
  return request<
    | { ok: true; user: { id: string; account: string }; isFirstLogin: boolean }
    | { ok: false; error: string }
  >(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ account, password }),
    },
  );
}

export async function getProfile(userId: string): Promise<UserProfile> {
  return request<UserProfile>("/users/" + userId + "/profile");
}

export async function updateProfile(userId: string, profile: UserProfile): Promise<UserProfile> {
  return request<UserProfile>("/users/" + userId + "/profile", {
    method: "PUT",
    body: JSON.stringify(profile),
  });
}

export async function getFoods(userId: string): Promise<FoodItem[]> {
  return request<FoodItem[]>("/users/" + userId + "/foods");
}

export async function createFood(userId: string, food: FoodItem): Promise<FoodItem> {
  return request<FoodItem>("/users/" + userId + "/foods", {
    method: "POST",
    body: JSON.stringify(food),
  });
}

export async function updateFood(userId: string, foodId: string, food: FoodItem): Promise<FoodItem> {
  return request<FoodItem>("/users/" + userId + "/foods/" + foodId, {
    method: "PUT",
    body: JSON.stringify(food),
  });
}

export async function deleteFood(userId: string, foodId: string): Promise<void> {
  return request<void>("/users/" + userId + "/foods/" + foodId, {
    method: "DELETE",
  });
}

export async function getFoodLogs(userId: string, date?: string): Promise<FoodLogEntry[]> {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  return request<FoodLogEntry[]>("/users/" + userId + "/food-logs" + query);
}

export async function createFoodLog(userId: string, entry: FoodLogEntry): Promise<FoodLogEntry> {
  return request<FoodLogEntry>("/users/" + userId + "/food-logs", {
    method: "POST",
    body: JSON.stringify(entry),
  });
}

export async function deleteFoodLog(userId: string, logId: string): Promise<void> {
  return request<void>("/users/" + userId + "/food-logs/" + logId, {
    method: "DELETE",
  });
}

export async function getFitnessGoal(userId: string): Promise<FitnessGoalResult | null> {
  return request<FitnessGoalResult | null>("/users/" + userId + "/fitness-goal");
}

export async function saveFitnessGoal(userId: string, goal: FitnessGoalResult): Promise<FitnessGoalResult> {
  return request<FitnessGoalResult>("/users/" + userId + "/fitness-goal", {
    method: "PUT",
    body: JSON.stringify(goal),
  });
}

export async function getPortfolio(userId: string): Promise<any[]> {
  return request<any[]>("/users/" + userId + "/portfolio");
}

export async function savePortfolio(userId: string, holdings: any[]): Promise<any[]> {
  return request<any[]>("/users/" + userId + "/portfolio", {
    method: "PUT",
    body: JSON.stringify(holdings),
  });
}
