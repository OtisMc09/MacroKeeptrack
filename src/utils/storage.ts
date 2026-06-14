import type {
  AuthUser,
  FitnessGoalResult,
  FoodItem,
  FoodLogEntry,
  PortfolioHolding,
  UserProfile,
} from "../types";
import { DEFAULT_FOOD_ICON, getFoodIcon, inferFoodIcon } from "./foodIcons";
import {
  DEFAULT_MEASUREMENT_UNITS,
  normalizeMeasurementUnits,
} from "./measurementUnits";

export const STORAGE_KEYS = {
  auth: "macro_app_auth",
  profile: "macro_app_profile",
  foodItems: "macro_app_food_items",
  foodLogs: "macro_app_food_logs",
  fitnessGoal: "macro_app_fitness_goal",
  session: "macro_app_session",
  portfolioHoldings: "macro_app_portfolio_holdings",
} as const;

export type LoginResult =
  | { ok: true; user: AuthUser; isFirstLogin: boolean }
  | { ok: false; error: string };

const memoryStore = new Map<string, unknown>();

function readJson<T>(key: string, fallback: T): T {
  return (memoryStore.get(key) as T | undefined) ?? fallback;
}

function writeJson<T>(key: string, value: T): void {
  memoryStore.set(key, value);
}

export function getStoredAuth(): AuthUser | null {
  return readJson<AuthUser | null>(STORAGE_KEYS.auth, null);
}

export function getActiveAuthUser(): AuthUser | null {
  const auth = getStoredAuth();
  return auth ? auth : null;
}

function saveSession(_account: string, _remember: boolean): void {
  // legacy helper retained for compatibility; the app now uses the local backend API.
}

export function loginWithLocalAccount(
  account: string,
  password: string,
  remember: boolean,
): LoginResult {
  const normalizedAccount = account.trim();
  const now = new Date().toISOString();
  const storedAuth = getStoredAuth();

  if (!storedAuth) {
    const user: AuthUser = {
      account: normalizedAccount,
      password,
      remember,
      createdAt: now,
      lastLoginAt: now,
    };

    writeJson(STORAGE_KEYS.auth, user);
    saveSession(user.account, remember);
    return { ok: true, user, isFirstLogin: true };
  }

  if (storedAuth.account !== normalizedAccount) {
    return { ok: false, error: "Tài khoản không đúng" };
  }

  if (storedAuth.password !== password) {
    return { ok: false, error: "Sai mật khẩu" };
  }

  const user: AuthUser = {
    ...storedAuth,
    remember,
    lastLoginAt: now,
  };

  writeJson(STORAGE_KEYS.auth, user);
  saveSession(user.account, remember);
  return { ok: true, user, isFirstLogin: false };
}

export function logoutLocalAccount(): void {
  memoryStore.delete(STORAGE_KEYS.session);
}

export function getUserProfile(account: string): UserProfile {
  const fallback: UserProfile = {
    name: account,
    currentWeightKg: 65,
    currentHeightCm: 170,
    currentBodyFatPercent: 20,
    updatedAt: new Date().toISOString(),
  };

  return readJson<UserProfile>(STORAGE_KEYS.profile, fallback);
}

export function saveUserProfile(profile: UserProfile): void {
  writeJson(STORAGE_KEYS.profile, profile);
}

const now = () => new Date().toISOString();

export const samplePortfolioHoldings: PortfolioHolding[] = [
  { id: "hold_aapl", symbol: "AAPL", name: "Apple", shares: 12.5, avgCost: 182.4, currentPrice: 191.2, currency: "USD", changePercent: 4.8 },
  { id: "hold_msft", symbol: "MSFT", name: "Microsoft", shares: 8, avgCost: 410.2, currentPrice: 423.6, currency: "USD", changePercent: 3.3 },
  { id: "hold_nvda", symbol: "NVDA", name: "NVIDIA", shares: 6, avgCost: 118.9, currentPrice: 126.4, currency: "USD", changePercent: 6.3 },
  { id: "hold_v", symbol: "V", name: "Visa", shares: 15, avgCost: 243.7, currentPrice: 249.1, currency: "USD", changePercent: 2.2 },
];

export const sampleFoods: FoodItem[] = [
  {
    id: "sample_rice",
    name: "Cơm trắng",
    icon: "🍚",
    caloriesPer100g: 130,
    carbPer100g: 28.2,
    fatPer100g: 0.3,
    proteinPer100g: 2.7,
    fiberPer100g: 0.4,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
  {
    id: "sample_chicken_breast",
    name: "Ức gà",
    icon: "🍗",
    caloriesPer100g: 165,
    carbPer100g: 0,
    fatPer100g: 3.6,
    proteinPer100g: 31,
    fiberPer100g: 0,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
  {
    id: "sample_egg",
    name: "Trứng gà",
    icon: "🥚",
    caloriesPer100g: 155,
    carbPer100g: 1.1,
    fatPer100g: 10.6,
    proteinPer100g: 13,
    fiberPer100g: 0,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
  {
    id: "sample_sweet_potato",
    name: "Khoai lang",
    icon: "🍠",
    caloriesPer100g: 86,
    carbPer100g: 20.1,
    fatPer100g: 0.1,
    proteinPer100g: 1.6,
    fiberPer100g: 3,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
  {
    id: "sample_banana",
    name: "Chuối",
    icon: "🍌",
    caloriesPer100g: 89,
    carbPer100g: 22.8,
    fatPer100g: 0.3,
    proteinPer100g: 1.1,
    fiberPer100g: 2.6,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
  {
    id: "sample_greek_yogurt",
    name: "Sữa chua Hy Lạp",
    icon: "🥣",
    caloriesPer100g: 59,
    carbPer100g: 3.6,
    fatPer100g: 0.4,
    proteinPer100g: 10,
    fiberPer100g: 0,
    units: DEFAULT_MEASUREMENT_UNITS,
    createdAt: now(),
    updatedAt: now(),
  },
];

function normalizeFoodItem(food: FoodItem): FoodItem {
  return {
    ...food,
    icon: getFoodIcon(food.icon ?? inferFoodIcon(food.name)),
    units: normalizeMeasurementUnits(food.units),
  };
}

function normalizeFoodLog(entry: FoodLogEntry): FoodLogEntry {
  return {
    ...entry,
    foodIcon: getFoodIcon(entry.foodIcon ?? DEFAULT_FOOD_ICON),
  };
}

function foodUnitsChanged(food: FoodItem, normalizedFood: FoodItem): boolean {
  if (!food.units || food.units.length !== normalizedFood.units.length) {
    return true;
  }

  return food.units.some((unit, index) => {
    const normalizedUnit = normalizedFood.units[index];

    return (
      unit.label !== normalizedUnit.label ||
      Number(unit.grams) !== normalizedUnit.grams
    );
  });
}

export function getFoodItems(): FoodItem[] {
  const foods = readJson<FoodItem[] | null>(STORAGE_KEYS.foodItems, null);

  if (!foods || foods.length === 0) {
    writeJson(STORAGE_KEYS.foodItems, sampleFoods);
    return sampleFoods;
  }

  const normalizedFoods = foods.map(normalizeFoodItem);
  const hasChangedData = foods.some(
    (food, index) =>
      !food.icon ||
      !food.units ||
      food.units.length === 0 ||
      foodUnitsChanged(food, normalizedFoods[index]),
  );

  if (hasChangedData) {
    writeJson(STORAGE_KEYS.foodItems, normalizedFoods);
  }

  return normalizedFoods;
}

export function saveFoodItems(items: FoodItem[]): void {
  writeJson(STORAGE_KEYS.foodItems, items);
}

export function getFoodLogs(): FoodLogEntry[] {
  const logs = readJson<FoodLogEntry[]>(STORAGE_KEYS.foodLogs, []);
  const normalizedLogs = logs.map(normalizeFoodLog);
  const hasMissingIcon = logs.some((entry) => !entry.foodIcon);

  if (hasMissingIcon) {
    writeJson(STORAGE_KEYS.foodLogs, normalizedLogs);
  }

  return normalizedLogs;
}

export function saveFoodLogs(logs: FoodLogEntry[]): void {
  writeJson(STORAGE_KEYS.foodLogs, logs);
}

export function getFitnessGoal(): FitnessGoalResult | null {
  return readJson<FitnessGoalResult | null>(STORAGE_KEYS.fitnessGoal, null);
}

export function saveFitnessGoal(goal: FitnessGoalResult): void {
  writeJson(STORAGE_KEYS.fitnessGoal, goal);
}

export function getPortfolioHoldings(): PortfolioHolding[] {
  const holdings = readJson<PortfolioHolding[] | null>(
    STORAGE_KEYS.portfolioHoldings,
    null,
  );

  if (!holdings || holdings.length === 0) {
    writeJson(STORAGE_KEYS.portfolioHoldings, samplePortfolioHoldings);
    return samplePortfolioHoldings;
  }

  return holdings;
}

export function savePortfolioHoldings(holdings: PortfolioHolding[]): void {
  writeJson(STORAGE_KEYS.portfolioHoldings, holdings);
}
