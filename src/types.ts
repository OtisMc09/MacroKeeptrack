export type PageId = "dashboard" | "goals" | "tracker" | "foods";

export type Gender = "Nam" | "Nữ";
export type MealType = "Sáng" | "Trưa" | "Tối" | "Phụ";
export type AmountUnit = string;

export interface AuthUser {
  id?: string;
  account: string;
  password: string;
  remember: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface UserProfile {
  name: string;
  currentWeightKg: number;
  currentHeightCm: number;
  currentBodyFatPercent: number;
  updatedAt: string;
}

export interface FitnessGoalInput {
  gender: Gender;
  age: number;
  currentWeightKg: number;
  currentHeightCm: number;
  currentBodyFatPercent: number;
  targetWeightKg: number;
  targetBodyFatPercent: number;
  durationWeeks: number;
  workoutFrequencyPerWeek: number;
}

export interface FitnessGoalResult {
  input: FitnessGoalInput;
  leanBodyMassKg: number;
  bmr: number;
  tdee: number;
  caloriesIn: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  fiberGrams: number;
  warning?: string;
  calculatedAt: string;
}

export interface MeasurementUnit {
  id: string;
  label: string;
  grams: number;
}

export interface FoodItem {
  id: string;
  name: string;
  icon: string;
  caloriesPer100g: number;
  carbPer100g: number;
  fatPer100g: number;
  proteinPer100g: number;
  fiberPer100g: number;
  units: MeasurementUnit[];
  createdAt: string;
  updatedAt: string;
}

export interface FoodEntry {
  id: string;
  date: string;
  mealType: string;
  description: string;
  calories: number;
  source: "telegram" | "web";
  createdAt: string;
  updatedAt?: string;
}

export interface FoodLogItem {
  foodId?: string;
  foodName: string;
  quantity: number;
  unit?: string;
  calories: number;
  carb?: number;
  fat?: number;
  protein?: number;
  fiber?: number;
}

export interface FoodLogEntry {
  id: string;
  userId?: string;
  date: string;
  meal: MealType;
  foodItemId?: string;
  foodName: string;
  foodIcon?: string;
  amount?: number;
  unit?: AmountUnit;
  items: FoodLogItem[];
  calories: number;
  carb: number;
  fat: number;
  protein: number;
  fiber: number;
  source: "web" | "telegram";
  createdAt: string;
  updatedAt?: string;
  mealType?: string;
  description?: string;
  totalCalories?: number;
}

export interface DailyNutritionSummary {
  calories: number;
  carb: number;
  fat: number;
  protein: number;
  fiber: number;
}

export interface PortfolioHolding {
  id: string;
  symbol: string;
  name: string;
  shares: number;
  avgCost: number;
  currentPrice: number;
  currency: string;
  changePercent: number;
}

export interface PortfolioAnalytics {
  totalCost: number;
  totalValue: number;
  totalGain: number;
  gainPercent: number;
  topPerformer: PortfolioHolding | null;
  worstPerformer: PortfolioHolding | null;
  holdings: PortfolioHolding[];
}
