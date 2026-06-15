import { FormEvent, useState } from "react";
import AlertTriangle from "lucide-react/dist/esm/icons/alert-triangle.js";
import Calculator from "lucide-react/dist/esm/icons/calculator.js";
import Save from "lucide-react/dist/esm/icons/save.js";
import type {
  FitnessGoalInput,
  FitnessGoalResult,
  Gender,
  UserProfile,
} from "../types";
import {
  calculateFitnessGoal,
  formatDateTime,
  formatNumber,
} from "../utils/calculations";

interface FitnessGoalPageProps {
  profile: UserProfile;
  savedGoal: FitnessGoalResult | null;
  onSaveGoal: (goal: FitnessGoalResult) => void;
  onSyncProfile: (input: FitnessGoalInput) => void;
  onToast: (message: string) => void;
}

interface GoalForm {
  gender: Gender;
  age: string;
  currentWeightKg: string;
  currentHeightCm: string;
  currentBodyFatPercent: string;
  targetWeightKg: string;
  targetBodyFatPercent: string;
  durationWeeks: string;
  workoutFrequencyPerWeek: string;
}

type GoalErrors = Partial<Record<keyof GoalForm, string>>;
type CustomTargetKey = "caloriesIn" | "proteinGrams" | "carbGrams" | "fatGrams";
type CustomMacroKey = Exclude<CustomTargetKey, "caloriesIn">;
type CustomTargetForm = Record<CustomTargetKey, string>;
type CustomTargetErrors = Partial<Record<CustomTargetKey, string>>;

function createInitialForm(
  profile: UserProfile,
  savedGoal: FitnessGoalResult | null,
): GoalForm {
  const source = savedGoal?.input;

  return {
    gender: source?.gender ?? "Nam",
    age: String(source?.age ?? 30),
    currentWeightKg: String(source?.currentWeightKg ?? profile.currentWeightKg),
    currentHeightCm: String(source?.currentHeightCm ?? profile.currentHeightCm),
    currentBodyFatPercent: String(
      source?.currentBodyFatPercent ?? profile.currentBodyFatPercent,
    ),
    targetWeightKg: String(source?.targetWeightKg ?? profile.currentWeightKg),
    targetBodyFatPercent: String(
      source?.targetBodyFatPercent ?? profile.currentBodyFatPercent,
    ),
    durationWeeks: String(source?.durationWeeks ?? 12),
    workoutFrequencyPerWeek: String(source?.workoutFrequencyPerWeek ?? 3),
  };
}

const numberFields: Array<{
  key: keyof Omit<GoalForm, "gender">;
  label: string;
  min: number;
  max?: number;
  step: string;
}> = [
  { key: "age", label: "Độ tuổi", min: 10, max: 80, step: "1" },
  {
    key: "currentWeightKg",
    label: "Cân nặng hiện tại, kg",
    min: 1,
    step: "0.1",
  },
  {
    key: "currentHeightCm",
    label: "Chiều cao hiện tại, cm",
    min: 1,
    step: "0.1",
  },
  {
    key: "currentBodyFatPercent",
    label: "Tỷ lệ mỡ cơ thể hiện tại, %",
    min: 0,
    max: 100,
    step: "0.1",
  },
  {
    key: "targetWeightKg",
    label: "Mục tiêu cân nặng, kg",
    min: 1,
    step: "0.1",
  },
  {
    key: "targetBodyFatPercent",
    label: "Mục tiêu lượng mỡ cơ thể, %",
    min: 0,
    max: 100,
    step: "0.1",
  },
  {
    key: "durationWeeks",
    label: "Thời gian thực hiện mục tiêu, tuần",
    min: 1,
    step: "1",
  },
  {
    key: "workoutFrequencyPerWeek",
    label: "Tần suất/cường độ tập luyện, lần/tuần",
    min: 0,
    step: "1",
  },
];

const resultMetrics = [
  { key: "leanBodyMassKg", label: "LBM", unit: "kg", color: "text-teal-800" },
  { key: "bmr", label: "BMR", unit: "kcal", color: "text-sky-800" },
  {
    key: "tdee",
    label: "TDEE / Calories Out",
    unit: "kcal",
    color: "text-indigo-800",
  },
  {
    key: "caloriesIn",
    label: "Calories In mục tiêu",
    unit: "kcal",
    color: "text-rose-800",
  },
  {
    key: "proteinGrams",
    label: "Protein",
    unit: "g/ngày",
    color: "text-emerald-800",
  },
  {
    key: "carbGrams",
    label: "Carb",
    unit: "g/ngày",
    color: "text-amber-800",
  },
  {
    key: "fatGrams",
    label: "Fat",
    unit: "g/ngày",
    color: "text-fuchsia-800",
  },
  {
    key: "fiberGrams",
    label: "Fiber",
    unit: "g/ngày",
    color: "text-lime-800",
  },
] as const;

const customTargetFields: Array<{
  key: CustomTargetKey;
  label: string;
  unit: string;
  isCalculated?: boolean;
}> = [
  { key: "caloriesIn", label: "Calories/day", unit: "kcal", isCalculated: true },
  { key: "proteinGrams", label: "Protein/day", unit: "g" },
  { key: "carbGrams", label: "Carbs/day", unit: "g" },
  { key: "fatGrams", label: "Fat/day", unit: "g" },
];

const emptyCustomTargetForm: CustomTargetForm = {
  caloriesIn: "",
  proteinGrams: "",
  carbGrams: "",
  fatGrams: "",
};

function calculateCaloriesFromMacros(
  proteinGrams: number,
  carbGrams: number,
  fatGrams: number,
): number {
  return Math.round(proteinGrams * 4 + carbGrams * 4 + fatGrams * 9);
}

function createCustomTargetForm(goal: FitnessGoalResult): CustomTargetForm {
  return {
    caloriesIn: String(Math.max(0, Math.round(Number(goal.caloriesIn) || 0))),
    proteinGrams: String(Math.max(0, Math.round(Number(goal.proteinGrams) || 0))),
    carbGrams: String(Math.max(0, Math.round(Number(goal.carbGrams) || 0))),
    fatGrams: String(Math.max(0, Math.round(Number(goal.fatGrams) || 0))),
  };
}

function applyCustomTargets(
  goal: FitnessGoalResult,
  targets: Record<CustomTargetKey, number>,
): FitnessGoalResult {
  return {
    ...goal,
    caloriesIn: targets.caloriesIn,
    proteinGrams: targets.proteinGrams,
    carbGrams: targets.carbGrams,
    fatGrams: targets.fatGrams,
  };
}

export default function FitnessGoalPage({
  profile,
  savedGoal,
  onSaveGoal,
  onSyncProfile,
  onToast,
}: FitnessGoalPageProps) {
  const [form, setForm] = useState<GoalForm>(() =>
    createInitialForm(profile, savedGoal),
  );
  const [errors, setErrors] = useState<GoalErrors>({});
  const [result, setResult] = useState<FitnessGoalResult | null>(savedGoal);
  const [customTargets, setCustomTargets] = useState<CustomTargetForm>(() =>
    savedGoal ? createCustomTargetForm(savedGoal) : emptyCustomTargetForm,
  );
  const [customTargetErrors, setCustomTargetErrors] =
    useState<CustomTargetErrors>({});
  const [hasCustomTargetOverride, setHasCustomTargetOverride] = useState(false);

  function validate(): FitnessGoalInput | null {
    const nextErrors: GoalErrors = {};
    const values = {
      age: Number(form.age),
      currentWeightKg: Number(form.currentWeightKg),
      currentHeightCm: Number(form.currentHeightCm),
      currentBodyFatPercent: Number(form.currentBodyFatPercent),
      targetWeightKg: Number(form.targetWeightKg),
      targetBodyFatPercent: Number(form.targetBodyFatPercent),
      durationWeeks: Number(form.durationWeeks),
      workoutFrequencyPerWeek: Number(form.workoutFrequencyPerWeek),
    };

    numberFields.forEach((field) => {
      const rawValue = form[field.key];
      const value = values[field.key];

      if (rawValue === "" || Number.isNaN(value)) {
        nextErrors[field.key] = "Trường này bắt buộc nhập";
        return;
      }

      if (value < field.min) {
        nextErrors[field.key] = `Giá trị tối thiểu là ${field.min}`;
        return;
      }

      if (field.max !== undefined && value > field.max) {
        nextErrors[field.key] = `Giá trị tối đa là ${field.max}`;
      }
    });

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    return {
      gender: form.gender,
      ...values,
    };
  }

  function validateCustomTargets(): Record<CustomTargetKey, number> | null {
    const nextErrors: CustomTargetErrors = {};
    const parsedTargets = {} as Record<CustomTargetKey, number>;

    customTargetFields.forEach((field) => {
      if (field.key === "caloriesIn") {
        return;
      }

      const rawValue = customTargets[field.key];
      const value = Number(rawValue);

      if (rawValue === "" || Number.isNaN(value)) {
        nextErrors[field.key] = "Trường này bắt buộc nhập";
        return;
      }

      if (value < 0) {
        nextErrors[field.key] = "Giá trị phải lớn hơn hoặc bằng 0";
        return;
      }

      parsedTargets[field.key] = Math.round(value);
    });

    setCustomTargetErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    parsedTargets.caloriesIn = calculateCaloriesFromMacros(
      parsedTargets.proteinGrams,
      parsedTargets.carbGrams,
      parsedTargets.fatGrams,
    );

    return parsedTargets;
  }

  function updateCustomMacroField(key: CustomMacroKey, value: string) {
    setCustomTargets((current) => {
      const nextTargets = {
        ...current,
        [key]: value,
      };
      const proteinGrams = Number(nextTargets.proteinGrams) || 0;
      const carbGrams = Number(nextTargets.carbGrams) || 0;
      const fatGrams = Number(nextTargets.fatGrams) || 0;

      return {
        ...nextTargets,
        caloriesIn: String(
          calculateCaloriesFromMacros(proteinGrams, carbGrams, fatGrams),
        ),
      };
    });
    setCustomTargetErrors((current) => ({
      ...current,
      [key]: undefined,
    }));
    setHasCustomTargetOverride(true);
  }

  function handleCalculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = validate();

    if (!input) {
      return;
    }

    const nextResult = calculateFitnessGoal(input);

    setResult(nextResult);
    if (!hasCustomTargetOverride) {
      setCustomTargets(createCustomTargetForm(nextResult));
      setCustomTargetErrors({});
    }
    onSyncProfile(input);
    onToast("Đã tính và đồng bộ hồ sơ sang Dashboard");
  }

  function handleSaveGoal() {
    const input = validate();

    if (!input) {
      return;
    }

    const nextResult = calculateFitnessGoal(input);

    setResult(nextResult);
    setCustomTargets(createCustomTargetForm(nextResult));
    setCustomTargetErrors({});
    setHasCustomTargetOverride(false);
    onSaveGoal(nextResult);
    onToast("Đã lưu mục tiêu và đồng bộ hồ sơ");
  }

  function handleSaveCustomGoal() {
    const input = validate();
    const parsedTargets = validateCustomTargets();

    if (!input || !parsedTargets) {
      return;
    }

    const nextResult = applyCustomTargets(
      calculateFitnessGoal(input),
      parsedTargets,
    );

    setResult(nextResult);
    setCustomTargets(createCustomTargetForm(nextResult));
    setHasCustomTargetOverride(true);
    onSaveGoal(nextResult);
    onSyncProfile(input);
    onToast("Đã lưu mục tiêu macro tùy chỉnh");
  }

  function handleResetCustomTargets() {
    if (!result) {
      return;
    }

    const formulaResult = calculateFitnessGoal(result.input);

    setResult(formulaResult);
    setCustomTargets(createCustomTargetForm(formulaResult));
    setCustomTargetErrors({});
    setHasCustomTargetOverride(false);
    onToast("Đã đặt lại mục tiêu theo công thức");
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-teal-700">
          Mục tiêu tập luyện
        </p>
        <h2 className="mt-1 text-2xl font-bold text-slate-950">
          Tính Calories & Macros
        </h2>
      </div>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <form className="app-card p-5" onSubmit={handleCalculate} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Giới tính</span>
              <select
                className="field-input"
                value={form.gender}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    gender: event.target.value as Gender,
                  }))
                }
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </label>

            {numberFields.map((field) => (
              <label key={field.key} className="block">
                <span className="field-label">{field.label}</span>
                <input
                  className="field-input"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  type="number"
                  value={form[field.key]}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                />
                {errors[field.key] && (
                  <p className="field-error">{errors[field.key]}</p>
                )}
              </label>
            ))}
          </div>

          <button type="submit" className="primary-button mt-5 w-full">
            <Calculator className="h-4 w-4" aria-hidden="true" />
            Tính Calories & Macros
          </button>
        </form>

        <div className="space-y-4">
          {result ? (
            <>
              <div className="app-card p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-500">
                      Kết quả
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-slate-950">
                      Calories & macros mục tiêu
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Tính lúc {formatDateTime(result.calculatedAt)}
                    </p>
                  </div>
                  <button type="button" className="primary-button" onClick={handleSaveGoal}>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Lưu mục tiêu
                  </button>
                </div>
              </div>

              {result.warning && (
                <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <p className="text-sm font-semibold">{result.warning}</p>
                </div>
              )}

              <div className="app-card p-5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-500">
                      Mốc mục tiêu sẽ dùng cho Macro Tracker
                    </p>
                    <h3 className="text-lg font-bold text-slate-950">
                      Tùy chỉnh mục tiêu Macro hằng ngày
                    </h3>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {customTargetFields.map((field) => (
                    <label key={field.key} className="block">
                      <span className="field-label">{field.label}</span>
                      <div className="relative">
                        <input
                          className="field-input pr-14"
                          min="0"
                          readOnly={field.isCalculated}
                          step="1"
                          type="number"
                          value={customTargets[field.key]}
                          onChange={(event) => {
                            if (field.key !== "caloriesIn") {
                              updateCustomMacroField(field.key, event.target.value);
                            }
                          }}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                          {field.unit}
                        </span>
                      </div>
                      {customTargetErrors[field.key] && (
                        <p className="field-error">
                          {customTargetErrors[field.key]}
                        </p>
                      )}
                      {field.key === "caloriesIn" && (
                        <p className="mt-1 text-xs font-medium text-slate-500">
                          Calories được tính tự động từ macro: protein/carbs x4, fat x9.
                        </p>
                      )}
                    </label>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleResetCustomTargets}
                  >
                    <Calculator className="h-4 w-4" aria-hidden="true" />
                    Đặt lại theo công thức
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleSaveCustomGoal}
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Lưu mục tiêu tùy chỉnh
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {resultMetrics.map((metric) => (
                  <div key={metric.key} className="app-card p-5">
                    <p className="text-sm font-semibold text-slate-500">
                      {metric.label}
                    </p>
                    <p className={`mt-3 text-3xl font-bold ${metric.color}`}>
                      {formatNumber(result[metric.key])}
                      <span className="ml-2 text-sm font-semibold text-slate-500">
                        {metric.unit}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="app-card flex min-h-72 items-center justify-center p-6 text-center">
              <div>
                <Calculator className="mx-auto h-10 w-10 text-teal-700" />
                <p className="mt-3 text-base font-semibold text-slate-700">
                  Nhập đầy đủ thông tin để tính mục tiêu.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
