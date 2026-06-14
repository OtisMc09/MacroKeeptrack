import type {
  AmountUnit,
  DailyNutritionSummary,
  FitnessGoalInput,
  FitnessGoalResult,
  FoodItem,
  FoodLogEntry,
  MealType,
  PortfolioAnalytics,
  PortfolioHolding,
} from "../types";

export const SAFETY_WARNING =
  "Mức calories in thấp hơn BMR. Bạn nên kéo dài thời gian mục tiêu để an toàn hơn cho hệ chuyển hóa.";

export function roundTo(value: number, fractionDigits = 1): number {
  const factor = 10 ** fractionDigits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatNumber(value: number, fractionDigits = 1): string {
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: 0,
  }).format(roundTo(value, fractionDigits));
}

export function getLocalDateKey(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function getYesterdayDateKey(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return getLocalDateKey(date);
}

export function formatDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function formatShortDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(year, month - 1, day));
}

export function getRecentDateKeys(dayCount: number): string[] {
  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (dayCount - 1 - index));
    return getLocalDateKey(date);
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) {
    return "Chưa cập nhật";
  }

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function getActivityFactor(workoutFrequencyPerWeek: number): number {
  if (workoutFrequencyPerWeek === 0) {
    return 1.2;
  }

  if (workoutFrequencyPerWeek >= 1 && workoutFrequencyPerWeek <= 3) {
    return 1.375;
  }

  if (workoutFrequencyPerWeek >= 4 && workoutFrequencyPerWeek <= 5) {
    return 1.55;
  }

  return 1.725;
}

export function getProteinFactor(workoutFrequencyPerWeek: number): number {
  if (workoutFrequencyPerWeek <= 3) {
    return 2;
  }

  if (workoutFrequencyPerWeek <= 5) {
    return 2.2;
  }

  return 2.5;
}

export function calculateFitnessGoal(input: FitnessGoalInput): FitnessGoalResult {
  const leanBodyMassKg =
    input.currentWeightKg * (1 - input.currentBodyFatPercent / 100);
  const bmr = 370 + 21.6 * leanBodyMassKg;
  const tdee = bmr * getActivityFactor(input.workoutFrequencyPerWeek);

  const currentFatKg =
    input.currentWeightKg * input.currentBodyFatPercent / 100;
  const targetFatKg = input.targetWeightKg * input.targetBodyFatPercent / 100;
  const deltaFatKg = currentFatKg - targetFatKg;
  const targetLeanBodyMassKg = input.targetWeightKg - targetFatKg;
  const deltaLeanKg = targetLeanBodyMassKg - leanBodyMassKg;
  const totalEnergyDelta = deltaFatKg * 7700 - deltaLeanKg * 6000;
  const days = input.durationWeeks * 7;
  const dailyEnergyDelta = totalEnergyDelta / days;
  const caloriesIn = tdee - dailyEnergyDelta;

  const proteinGrams =
    leanBodyMassKg * getProteinFactor(input.workoutFrequencyPerWeek);
  const proteinKcal = proteinGrams * 4;
  const fatKcal = caloriesIn * 0.25;
  const fatGrams = fatKcal / 9;
  const carbKcal = caloriesIn - (proteinKcal + fatKcal);
  const carbGrams = carbKcal / 4;
  const fiberGrams = caloriesIn / 1000 * 14;

  return {
    input,
    leanBodyMassKg,
    bmr,
    tdee,
    caloriesIn,
    proteinGrams,
    carbGrams,
    fatGrams,
    fiberGrams,
    warning: caloriesIn < bmr ? SAFETY_WARNING : undefined,
    calculatedAt: new Date().toISOString(),
  };
}

function toNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeFoodLogEntry(raw: any): FoodLogEntry {
  const legacyItems = Array.isArray(raw?.items)
    ? raw.items
    : [];

  const singleItem = legacyItems.length > 0
    ? legacyItems[0]
    : {
        foodId: raw?.foodItemId ?? raw?.foodId,
        foodName: raw?.foodName ?? raw?.description ?? "Món ăn",
        quantity: raw?.amount ?? 1,
        unit: raw?.unit,
        calories: toNumber(raw?.calories ?? raw?.totalCalories ?? 0),
        carb: toNumber(raw?.carb ?? 0),
        fat: toNumber(raw?.fat ?? 0),
        protein: toNumber(raw?.protein ?? 0),
        fiber: toNumber(raw?.fiber ?? 0),
      };

  const normalizedItems = legacyItems.length > 0
    ? legacyItems.map((item: any) => ({
        foodId: item?.foodId,
        foodName: item?.foodName ?? "Món ăn",
        quantity: toNumber(item?.quantity ?? 1),
        unit: item?.unit,
        calories: toNumber(item?.calories ?? 0),
        carb: toNumber(item?.carb ?? 0),
        fat: toNumber(item?.fat ?? 0),
        protein: toNumber(item?.protein ?? 0),
        fiber: toNumber(item?.fiber ?? 0),
      }))
    : [
        {
          foodId: singleItem.foodId,
          foodName: singleItem.foodName,
          quantity: toNumber(singleItem.quantity ?? raw?.amount ?? 1),
          unit: singleItem.unit ?? raw?.unit,
          calories: toNumber(singleItem.calories ?? raw?.calories ?? raw?.totalCalories ?? 0),
          carb: toNumber(singleItem.carb ?? raw?.carb ?? 0),
          fat: toNumber(singleItem.fat ?? raw?.fat ?? 0),
          protein: toNumber(singleItem.protein ?? raw?.protein ?? 0),
          fiber: toNumber(singleItem.fiber ?? raw?.fiber ?? 0),
        },
      ];

  const calories = toNumber(raw?.calories ?? raw?.totalCalories ?? normalizedItems.reduce((sum: number, item: any) => sum + toNumber(item.calories), 0));
  const carb = toNumber(raw?.carb ?? normalizedItems.reduce((sum: number, item: any) => sum + toNumber(item.carb), 0));
  const fat = toNumber(raw?.fat ?? normalizedItems.reduce((sum: number, item: any) => sum + toNumber(item.fat), 0));
  const protein = toNumber(raw?.protein ?? normalizedItems.reduce((sum: number, item: any) => sum + toNumber(item.protein), 0));
  const fiber = toNumber(raw?.fiber ?? normalizedItems.reduce((sum: number, item: any) => sum + toNumber(item.fiber), 0));
  const source = raw?.source === "telegram" ? "telegram" : "web";
  const meal = (raw?.meal ?? raw?.mealType ?? "Sáng") as MealType;

  return {
    id: raw?.id ?? createId("log"),
    userId: raw?.userId,
    date: raw?.date ?? getLocalDateKey(),
    meal,
    foodItemId: raw?.foodItemId ?? raw?.foodId,
    foodName: raw?.foodName ?? raw?.description ?? normalizedItems[0]?.foodName ?? "Món ăn",
    foodIcon: raw?.foodIcon,
    amount: raw?.amount ?? normalizedItems[0]?.quantity,
    unit: raw?.unit ?? normalizedItems[0]?.unit,
    items: normalizedItems,
    calories,
    carb,
    fat,
    protein,
    fiber,
    source,
    createdAt: raw?.createdAt ?? new Date().toISOString(),
    updatedAt: raw?.updatedAt,
    mealType: raw?.mealType,
    description: raw?.description,
    totalCalories: toNumber(raw?.totalCalories ?? calories),
  };
}

export function calculateFoodLogEntry(
  food: FoodItem,
  date: string,
  amount: number,
  unit: AmountUnit,
  unitGrams: number,
  meal: MealType,
): FoodLogEntry {
  const multiplier = amountToGrams(amount, unitGrams) / 100;
  const calories = food.caloriesPer100g * multiplier;
  const carb = food.carbPer100g * multiplier;
  const fat = food.fatPer100g * multiplier;
  const protein = food.proteinPer100g * multiplier;
  const fiber = food.fiberPer100g * multiplier;
  const createdAt = new Date().toISOString();

  return normalizeFoodLogEntry({
    id: createId("log"),
    date,
    meal,
    foodItemId: food.id,
    foodName: food.name,
    foodIcon: food.icon,
    amount,
    unit,
    items: [
      {
        foodId: food.id,
        foodName: food.name,
        quantity: amount,
        unit,
        calories,
        carb,
        fat,
        protein,
        fiber,
      },
    ],
    calories,
    carb,
    fat,
    protein,
    fiber,
    source: "web",
    createdAt,
  });
}

export function amountToGrams(amount: number, gramsPerUnit: number): number {
  return amount * gramsPerUnit;
}

export function summarizeDailyNutrition(
  entries: FoodLogEntry[],
): DailyNutritionSummary {
  return entries.reduce<DailyNutritionSummary>(
    (summary, entry) => {
      const normalized = normalizeFoodLogEntry(entry);
      return {
        calories: summary.calories + (normalized.calories ?? 0),
        carb: summary.carb + (normalized.carb ?? 0),
        fat: summary.fat + (normalized.fat ?? 0),
        protein: summary.protein + (normalized.protein ?? 0),
        fiber: summary.fiber + (normalized.fiber ?? 0),
      };
    },
    {
      calories: 0,
      carb: 0,
      fat: 0,
      protein: 0,
      fiber: 0,
    },
  );
}

export function createId(prefix: string): string {
  const cryptoRef =
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto
      : null;

  if (cryptoRef) {
    return `${prefix}_${cryptoRef.randomUUID()}`;
  }

  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function calculatePortfolioAnalytics(
  holdings: PortfolioHolding[],
): PortfolioAnalytics {
  const totalCost = holdings.reduce(
    (sum, holding) => sum + holding.shares * holding.avgCost,
    0,
  );
  const totalValue = holdings.reduce(
    (sum, holding) => sum + holding.shares * holding.currentPrice,
    0,
  );
  const totalGain = totalValue - totalCost;
  const gainPercent = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;

  const sortedByPerformance = [...holdings].sort(
    (left, right) =>
      right.shares * right.currentPrice - left.shares * left.currentPrice,
  );

  return {
    totalCost,
    totalValue,
    totalGain,
    gainPercent,
    topPerformer: sortedByPerformance[0] ?? null,
    worstPerformer: sortedByPerformance[sortedByPerformance.length - 1] ?? null,
    holdings,
  };
}

export function syncPortfolioPrices(
  holdings: PortfolioHolding[],
): PortfolioHolding[] {
  return holdings.map((holding, index) => {
    const drift = Math.sin((index + 1) * 0.75) * 0.015 + 0.003;
    const nextPrice = holding.currentPrice * (1 + drift);

    return {
      ...holding,
      currentPrice: roundTo(nextPrice, 2),
      changePercent: roundTo(drift * 100, 1),
    };
  });
}
