import { FormEvent, useEffect, useMemo, useState } from "react";
import CalendarDays from "lucide-react/dist/esm/icons/calendar-days.js";
import Plus from "lucide-react/dist/esm/icons/plus.js";
import Trash2 from "lucide-react/dist/esm/icons/trash-2.js";
import type {
  AmountUnit,
  DailyNutritionSummary,
  FitnessGoalResult,
  FoodItem,
  FoodLogEntry,
  MealType,
} from "../types";
import {
  calculateFoodLogEntry,
  formatNumber,
  getLocalDateKey,
  summarizeDailyNutrition,
} from "../utils/calculations";
import { getFoodIcon } from "../utils/foodIcons";
import { normalizeMeasurementUnits } from "../utils/measurementUnits";

interface MacroTrackerPageProps {
  foodItems: FoodItem[];
  logs: FoodLogEntry[];
  fitnessGoal: FitnessGoalResult | null;
  onAddLog: (entry: FoodLogEntry) => void;
  onDeleteLog: (entryId: string) => void;
  onToast: (message: string) => void;
}

interface TrackerErrors {
  food?: string;
  amount?: string;
}

const mealOptions: MealType[] = ["Sáng", "Trưa", "Tối", "Phụ"];

const targetMetrics = [
  {
    key: "carb",
    label: "Carb",
    unit: "g",
    targetKey: "carbGrams",
    color: "bg-sky-600",
  },
  {
    key: "fat",
    label: "Fat",
    unit: "g",
    targetKey: "fatGrams",
    color: "bg-amber-500",
  },
  {
    key: "protein",
    label: "Protein",
    unit: "g",
    targetKey: "proteinGrams",
    color: "bg-rose-600",
  },
  {
    key: "fiber",
    label: "Fiber",
    unit: "g",
    targetKey: "fiberGrams",
    color: "bg-emerald-600",
  },
] as const;

function CaloriesProgress({
  summary,
  fitnessGoal,
}: {
  summary: DailyNutritionSummary;
  fitnessGoal: FitnessGoalResult | null;
}) {
  const targetCalories = fitnessGoal?.caloriesIn ?? 0;
  const percentage =
    targetCalories > 0
      ? Math.min(summary.calories / targetCalories * 100, 100)
      : 0;
  const remaining = Math.max(targetCalories - summary.calories, 0);
  const overflow = Math.max(summary.calories - targetCalories, 0);

  return (
    <section className="app-card p-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            Tổng calories ngày đang chọn
          </p>
          <p className="mt-3 text-5xl font-bold text-teal-800">
            {formatNumber(summary.calories)}
            <span className="ml-2 text-lg font-semibold text-slate-500">
              kcal
            </span>
          </p>
          {fitnessGoal ? (
            <p className="mt-3 text-sm font-medium text-slate-500">
              Mục tiêu {formatNumber(targetCalories)} kcal ·{" "}
              {overflow > 0
                ? `Vượt ${formatNumber(overflow)} kcal`
                : `Còn thiếu ${formatNumber(remaining)} kcal`}
            </p>
          ) : (
            <p className="mt-3 text-sm font-medium text-slate-500">
              Chưa có mục tiêu calories đã lưu.
            </p>
          )}
        </div>

        <div
          className="relative mx-auto flex h-40 w-40 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(#0f766e ${percentage}%, #e2e8f0 ${percentage}% 100%)`,
          }}
          aria-label={`Tiến độ calories ${formatNumber(percentage, 0)}%`}
        >
          <div className="absolute inset-4 rounded-full bg-white" />
          <div className="relative text-center">
            <p className="text-3xl font-bold text-slate-950">
              {formatNumber(percentage, 0)}%
            </p>
            <p className="text-xs font-semibold text-slate-500">progress</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function DailyTargetProgress({
  summary,
  fitnessGoal,
}: {
  summary: DailyNutritionSummary;
  fitnessGoal: FitnessGoalResult | null;
}) {
  if (!fitnessGoal) {
    return (
      <section className="app-card p-5">
        <h3 className="text-lg font-bold text-slate-950">
          Tiến độ macro ngày đang chọn
        </h3>
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm font-medium text-slate-500">
          Chưa có mục tiêu đã lưu để so sánh.
        </div>
      </section>
    );
  }

  return (
    <section className="app-card p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            Đã tiêu thụ / còn thiếu
          </p>
          <h3 className="text-lg font-bold text-slate-950">
            Tiến độ 4 macro ngày đang chọn
          </h3>
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        {targetMetrics.map((metric) => {
          const consumed = summary[metric.key];
          const target = Math.max(fitnessGoal[metric.targetKey], 0);
          const percentage =
            target > 0 ? Math.min(consumed / target * 100, 100) : 0;
          const remaining = Math.max(target - consumed, 0);
          const overflow = Math.max(consumed - target, 0);

          return (
            <div key={metric.key}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-slate-800">
                  {metric.label}
                </span>
                <span className="text-slate-500">
                  {formatNumber(consumed)} / {formatNumber(target)} {metric.unit}
                  {" · "}
                  {overflow > 0
                    ? `Vượt ${formatNumber(overflow)} ${metric.unit}`
                    : `Còn thiếu ${formatNumber(remaining)} ${metric.unit}`}
                </span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`${metric.color} transition-all`}
                  style={{ width: `${percentage}%` }}
                />
                <div className="flex-1 bg-slate-200" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function MacroTrackerPage({
  foodItems,
  logs,
  fitnessGoal,
  onAddLog,
  onDeleteLog,
  onToast,
}: MacroTrackerPageProps) {
  const [date, setDate] = useState(getLocalDateKey());
  const [selectedFoodId, setSelectedFoodId] = useState("");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<AmountUnit>("g");
  const [meal, setMeal] = useState<MealType>("Sáng");
  const [errors, setErrors] = useState<TrackerErrors>({});

  const selectedFood = foodItems.find((food) => food.id === selectedFoodId);
  const unitOptions = selectedFood
    ? normalizeMeasurementUnits(selectedFood.units)
    : [];
  const selectedUnit = unitOptions.find((unitOption) => unitOption.label === unit);
  const dailyEntries = useMemo(
    () => logs.filter((entry) => entry.date === date),
    [logs, date],
  );
  const entriesByMeal = useMemo(() => {
    return mealOptions.reduce<Record<MealType, FoodLogEntry[]>>(
      (groupedEntries, mealOption) => ({
        ...groupedEntries,
        [mealOption]: dailyEntries.filter(
          (entry) => entry.meal === mealOption,
        ),
      }),
      {
        Sáng: [],
        Trưa: [],
        Tối: [],
        Phụ: [],
      },
    );
  }, [dailyEntries]);
  const summary = useMemo(
    () => summarizeDailyNutrition(dailyEntries),
    [dailyEntries],
  );

  useEffect(() => {
    if (!selectedFood) {
      return;
    }

    const normalizedUnits = normalizeMeasurementUnits(selectedFood.units);
    const hasCurrentUnit = normalizedUnits.some(
      (unitOption) => unitOption.label === unit,
    );

    if (!hasCurrentUnit) {
      setUnit(normalizedUnits[0].label);
    }
  }, [selectedFood, unit]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: TrackerErrors = {};
    const parsedAmount = Number(amount);

    if (!selectedFood) {
      nextErrors.food = "Chọn một món ăn";
    }

    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "Lượng ăn phải lớn hơn 0";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || !selectedFood || !selectedUnit) {
      return;
    }

    onAddLog(
      calculateFoodLogEntry(
        selectedFood,
        date,
        parsedAmount,
        selectedUnit.label,
        selectedUnit.grams,
        meal,
      ),
    );
    setAmount("");
    onToast("Đã thêm vào nhật ký");
  }

  function handleDelete(entryId: string) {
    if (!window.confirm("Xoá món này khỏi nhật ký?")) {
      return;
    }

    onDeleteLog(entryId);
    onToast("Đã xoá khỏi nhật ký");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-teal-700">
            Macro keep track
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-950">
            Nhật ký ăn uống
          </h2>
        </div>
        <label className="block w-full sm:w-64">
          <span className="field-label">Ngày theo dõi</span>
          <div className="relative">
            <CalendarDays
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              className="field-input pl-9"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </label>
      </div>

      <CaloriesProgress summary={summary} fitnessGoal={fitnessGoal} />

      <DailyTargetProgress summary={summary} fitnessGoal={fitnessGoal} />

      <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <div>
          <form className="app-card p-5" onSubmit={handleSubmit} noValidate>
            <h3 className="text-lg font-bold text-slate-950">
              Thêm vào nhật ký
            </h3>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="field-label">Món ăn</span>
                <select
                  className="field-input"
                  value={selectedFoodId}
                  onChange={(event) => {
                    const nextFood = foodItems.find(
                      (food) => food.id === event.target.value,
                    );
                    setSelectedFoodId(event.target.value);

                    if (nextFood) {
                      setUnit(normalizeMeasurementUnits(nextFood.units)[0].label);
                    }
                  }}
                  disabled={foodItems.length === 0}
                >
                  <option value="">Chọn món ăn</option>
                  {foodItems.map((food) => (
                    <option key={food.id} value={food.id}>
                      {getFoodIcon(food.icon)} {food.name} ·{" "}
                      {formatNumber(food.caloriesPer100g)} kcal / 100g
                    </option>
                  ))}
                </select>
                {errors.food && <p className="field-error">{errors.food}</p>}
              </label>

              <label className="block">
                <span className="field-label">Lượng ăn</span>
                <input
                  className="field-input"
                  min="0"
                  step="0.1"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
                {errors.amount && (
                  <p className="field-error">{errors.amount}</p>
                )}
              </label>

              <label className="block">
                <span className="field-label">Đơn vị</span>
                <select
                  className="field-input"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  disabled={!selectedFood}
                >
                  {unitOptions.map((option) => (
                    <option key={option.id} value={option.label}>
                      {option.label} ({formatNumber(option.grams)}g)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="field-label">Bữa ăn trong ngày</span>
                <select
                  className="field-input"
                  value={meal}
                  onChange={(event) => setMeal(event.target.value as MealType)}
                >
                  {mealOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {selectedFood && (
              <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                <span className="font-semibold text-slate-900">
                  {getFoodIcon(selectedFood.icon)} {selectedFood.name}
                </span>
                <span className="ml-2">
                  {formatNumber(selectedFood.caloriesPer100g)} kcal / 100g
                </span>
                {selectedUnit && (
                  <span className="ml-2">
                    · {selectedUnit.label} = {formatNumber(selectedUnit.grams)}g
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              className="primary-button mt-5 w-full"
              disabled={foodItems.length === 0}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm vào nhật ký
            </button>
          </form>
        </div>

        <div className="app-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-lg font-bold text-slate-950">
              Nhật ký món ăn
            </h3>
          </div>

          {dailyEntries.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Chưa có món ăn nào trong ngày này.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {mealOptions.map((mealOption) => {
                const mealEntries = entriesByMeal[mealOption];
                const mealSummary = summarizeDailyNutrition(mealEntries);

                return (
                  <section key={mealOption}>
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-5 py-3">
                      <h4 className="font-bold text-slate-950">
                        Bữa {mealOption}
                      </h4>
                      <span className="text-sm font-semibold text-slate-500">
                        {mealEntries.length} món ·{" "}
                        {formatNumber(mealSummary.calories)} kcal
                      </span>
                    </div>

                    {mealEntries.length === 0 ? (
                      <div className="px-5 py-5 text-sm text-slate-500">
                        Chưa có món cho bữa này.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 text-sm">
                          <thead className="bg-white text-left text-xs font-bold uppercase text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Tên món</th>
                              <th className="px-5 py-3">Lượng</th>
                              <th className="px-5 py-3">Calories</th>
                              <th className="px-5 py-3">Carb</th>
                              <th className="px-5 py-3">Fat</th>
                              <th className="px-5 py-3">Protein</th>
                              <th className="px-5 py-3">Fiber</th>
                              <th className="px-5 py-3">Xoá</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {mealEntries.map((entry) => {
                              const displayName = entry.foodName || entry.items.map((item) => item.foodName).join(", ");
                              const displayQuantity = entry.items.length > 0
                                ? entry.items.map((item) => `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`).join(" / ")
                                : `${formatNumber(entry.amount ?? 0)} ${entry.unit ?? ""}`;

                              return (
                                <tr key={entry.id}>
                                  <td className="px-5 py-3 font-semibold text-slate-900">
                                    <span className="flex items-center gap-3">
                                      <span
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg"
                                        aria-hidden="true"
                                      >
                                        {getFoodIcon(entry.foodIcon || "🍽️")}
                                      </span>
                                      <span>
                                        <span className="block">{displayName}</span>
                                        {entry.source === "telegram" && (
                                          <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                                            Telegram
                                          </span>
                                        )}
                                        {entry.items.length > 1 && (
                                          <span className="mt-1 block text-xs font-medium text-slate-500">
                                            {entry.items.map((item) => `${item.foodName} x${item.quantity}`).join(" · ")}
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                  </td>
                                  <td className="px-5 py-3 text-slate-600">{displayQuantity}</td>
                                  <td className="px-5 py-3">{formatNumber(entry.calories ?? 0)}</td>
                                  <td className="px-5 py-3">{formatNumber(entry.carb ?? 0)}</td>
                                  <td className="px-5 py-3">{formatNumber(entry.fat ?? 0)}</td>
                                  <td className="px-5 py-3">{formatNumber(entry.protein ?? 0)}</td>
                                  <td className="px-5 py-3">{formatNumber(entry.fiber ?? 0)}</td>

                                  <td className="px-5 py-3">
                                    <button
                                      type="button"
                                      title="Xoá entry"
                                      className="danger-button px-2"
                                      onClick={() => handleDelete(entry.id)}
                                    >
                                      <Trash2
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
