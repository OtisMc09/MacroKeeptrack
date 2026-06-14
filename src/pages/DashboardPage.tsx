import { FormEvent, useMemo, useState } from "react";
import Edit3 from "lucide-react/dist/esm/icons/edit-3.js";
import Save from "lucide-react/dist/esm/icons/save.js";
import X from "lucide-react/dist/esm/icons/x.js";
import type {
  DailyNutritionSummary,
  FoodLogEntry,
  PortfolioHolding,
  UserProfile,
} from "../types";
import {
  calculatePortfolioAnalytics,
  formatDate,
  formatDateTime,
  formatNumber,
  formatShortDate,
  getLocalDateKey,
  getYesterdayDateKey,
  summarizeDailyNutrition,
} from "../utils/calculations";
import { getFoodIcon } from "../utils/foodIcons";

interface DashboardPageProps {
  profile: UserProfile;
  logs: FoodLogEntry[];
  portfolioHoldings: PortfolioHolding[];
  onSaveProfile: (profile: UserProfile) => void;
  onSyncPortfolio: () => void;
  onToast: (message: string) => void;
}

interface ProfileForm {
  name: string;
  currentWeightKg: string;
  currentHeightCm: string;
  currentBodyFatPercent: string;
}

type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

const MAX_CHART_DAYS = 30;

const macroSummaryCards: Array<{
  key: keyof Omit<DailyNutritionSummary, "calories">;
  label: string;
  unit: string;
  color: string;
}> = [
  { key: "carb", label: "Carb", unit: "g", color: "text-sky-800" },
  { key: "fat", label: "Fat", unit: "g", color: "text-amber-700" },
  { key: "protein", label: "Protein", unit: "g", color: "text-rose-800" },
  { key: "fiber", label: "Fiber", unit: "g", color: "text-emerald-800" },
];

function createProfileForm(profile: UserProfile): ProfileForm {
  return {
    name: profile.name,
    currentWeightKg: String(profile.currentWeightKg),
    currentHeightCm: String(profile.currentHeightCm),
    currentBodyFatPercent: String(profile.currentBodyFatPercent),
  };
}

function getDateFromKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(dateKey: string, days: number): string {
  const date = getDateFromKey(dateKey);
  date.setDate(date.getDate() + days);
  return getLocalDateKey(date);
}

function getInclusiveDayCount(startDateKey: string, endDateKey: string): number {
  const start = getDateFromKey(startDateKey).getTime();
  const end = getDateFromKey(endDateKey).getTime();
  return Math.floor((end - start) / 86_400_000) + 1;
}

function getDateRangeKeys(startDateKey: string, endDateKey: string): string[] {
  const dayCount = Math.min(
    MAX_CHART_DAYS,
    Math.max(1, getInclusiveDayCount(startDateKey, endDateKey)),
  );

  return Array.from({ length: dayCount }, (_, index) =>
    addDays(startDateKey, index),
  );
}

function DailyConsumptionChart({ logs }: { logs: FoodLogEntry[] }) {
  const today = getLocalDateKey();
  const defaultStartDate = addDays(today, -6);
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(today);
  const dailyData = useMemo(() => {
    return getDateRangeKeys(startDate, endDate).map((dateKey) => {
      const summary = summarizeDailyNutrition(
        logs.filter((entry) => entry.date === dateKey),
      );

      return {
        dateKey,
        summary,
      };
    });
  }, [logs, startDate, endDate]);
  const maxCalories = Math.max(
    1,
    ...dailyData.map((item) => item.summary.calories),
  );
  const chartDayCount = dailyData.length;
  const isRangeCapped =
    getInclusiveDayCount(startDate, endDate) > MAX_CHART_DAYS;

  function getBarHeight(value: number, maxValue: number): number {
    if (value <= 0) {
      return 0;
    }

    return Math.max(8, value / maxValue * 150);
  }

  function handleStartDateChange(nextStartDate: string) {
    if (!nextStartDate) {
      return;
    }

    if (nextStartDate > endDate) {
      setStartDate(nextStartDate);
      setEndDate(nextStartDate);
      return;
    }

    setStartDate(nextStartDate);

    if (getInclusiveDayCount(nextStartDate, endDate) > MAX_CHART_DAYS) {
      setEndDate(addDays(nextStartDate, MAX_CHART_DAYS - 1));
    }
  }

  function handleEndDateChange(nextEndDate: string) {
    if (!nextEndDate) {
      return;
    }

    if (nextEndDate < startDate) {
      setStartDate(nextEndDate);
      setEndDate(nextEndDate);
      return;
    }

    setEndDate(nextEndDate);

    if (getInclusiveDayCount(startDate, nextEndDate) > MAX_CHART_DAYS) {
      setStartDate(addDays(nextEndDate, -(MAX_CHART_DAYS - 1)));
    }
  }

  return (
    <section className="app-card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            Tối đa {MAX_CHART_DAYS} ngày
          </p>
          <h3 className="text-lg font-bold text-slate-950">
            Calories đã tiêu thụ theo ngày
          </h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Từ ngày</span>
            <input
              className="field-input"
              max={endDate}
              type="date"
              value={startDate}
              onChange={(event) => handleStartDateChange(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="field-label">Đến ngày</span>
            <input
              className="field-input"
              min={startDate}
              type="date"
              value={endDate}
              onChange={(event) => handleEndDateChange(event.target.value)}
            />
          </label>
        </div>
      </div>

      {isRangeCapped && (
        <p className="mt-3 text-sm font-medium text-amber-700">
          Khoảng ngày được giới hạn còn {MAX_CHART_DAYS} ngày.
        </p>
      )}

      <div className="mt-6 overflow-x-auto">
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${chartDayCount}, minmax(3.5rem, 1fr))`,
            minWidth: `${Math.max(28, chartDayCount * 4)}rem`,
          }}
        >
          {dailyData.map((item) => {
            const calorieHeight = getBarHeight(
              item.summary.calories,
              maxCalories,
            );

            return (
              <div key={item.dateKey} className="flex flex-col items-center">
                <div className="flex h-52 w-full items-end justify-center border-b border-slate-200 pb-2">
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      {formatNumber(item.summary.calories, 0)}
                    </span>
                    <div
                      className="w-8 rounded-t bg-teal-700"
                      style={{ height: `${calorieHeight}px` }}
                      title={`${formatNumber(item.summary.calories)} kcal`}
                    />
                    <span className="text-[10px] font-semibold text-slate-500">
                      kcal
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  {formatShortDate(item.dateKey)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function DashboardPage({
  profile,
  logs,
  portfolioHoldings,
  onSaveProfile,
  onSyncPortfolio,
  onToast,
}: DashboardPageProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<ProfileForm>(() =>
    createProfileForm(profile),
  );
  const [errors, setErrors] = useState<ProfileErrors>({});
  const yesterday = getYesterdayDateKey();
  const yesterdayEntries = useMemo(
    () => logs.filter((entry) => entry.date === yesterday),
    [logs, yesterday],
  );
  const summary = useMemo(
    () => summarizeDailyNutrition(yesterdayEntries),
    [yesterdayEntries],
  );
  const portfolioAnalytics = useMemo(
    () => calculatePortfolioAnalytics(portfolioHoldings),
    [portfolioHoldings],
  );

  function openEditor() {
    setForm(createProfileForm(profile));
    setErrors({});
    setIsEditing(true);
  }

  function validate(): boolean {
    const nextErrors: ProfileErrors = {};
    const weight = Number(form.currentWeightKg);
    const height = Number(form.currentHeightCm);
    const bodyFat = Number(form.currentBodyFatPercent);

    if (!form.name.trim()) {
      nextErrors.name = "Tên bắt buộc nhập";
    }

    if (!form.currentWeightKg || weight <= 0) {
      nextErrors.currentWeightKg = "Cân nặng phải lớn hơn 0";
    }

    if (!form.currentHeightCm || height <= 0) {
      nextErrors.currentHeightCm = "Chiều cao phải lớn hơn 0";
    }

    if (
      !form.currentBodyFatPercent ||
      bodyFat < 0 ||
      bodyFat > 100
    ) {
      nextErrors.currentBodyFatPercent = "Lượng mỡ phải từ 0 đến 100%";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    onSaveProfile({
      name: form.name.trim(),
      currentWeightKg: Number(form.currentWeightKg),
      currentHeightCm: Number(form.currentHeightCm),
      currentBodyFatPercent: Number(form.currentBodyFatPercent),
      updatedAt: new Date().toISOString(),
    });
    setIsEditing(false);
    onToast("Đã lưu hồ sơ");
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-teal-700">
          Dữ liệu ngày {formatDate(yesterday)}
        </p>
        <h2 className="mt-1 text-2xl font-bold text-slate-950">Dashboard</h2>
      </div>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="app-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Hồ sơ người dùng
              </p>
              <h3 className="mt-1 text-xl font-bold text-slate-950">
                {profile.name}
              </h3>
            </div>
            <button type="button" className="secondary-button" onClick={openEditor}>
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              Sửa
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Cân nặng
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatNumber(profile.currentWeightKg)} kg
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Chiều cao
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatNumber(profile.currentHeightCm)} cm
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Mỡ cơ thể
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatNumber(profile.currentBodyFatPercent)}%
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Cập nhật lần cuối: {formatDateTime(profile.updatedAt)}
          </p>
        </div>

        <div className="app-card p-5">
          <p className="text-sm font-semibold text-slate-500">
            Tổng calo ngày D-1
          </p>
          <p className="mt-4 text-4xl font-bold text-teal-800">
            {formatNumber(summary.calories)}
            <span className="ml-2 text-base font-semibold text-slate-500">
              kcal
            </span>
          </p>
          <p className="mt-3 text-sm text-slate-500">
            {yesterdayEntries.length} món đã ghi nhận
          </p>
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-500">
              Chi tiết macro ngày D-1
            </p>
            <h3 className="text-lg font-bold text-slate-950">
              Carb, fat, protein và fiber
            </h3>
          </div>
          <p className="text-sm font-medium text-slate-500">
            {formatDate(yesterday)}
          </p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {macroSummaryCards.map((metric) => (
            <div key={metric.key} className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {metric.label}
              </p>
              <p className={`mt-2 text-2xl font-bold ${metric.color}`}>
                {formatNumber(summary[metric.key])}
                <span className="ml-2 text-sm font-semibold text-slate-500">
                  {metric.unit}
                </span>
              </p>
            </div>
          ))}
        </div>
      </section>


      <DailyConsumptionChart logs={logs} />

      <section className="app-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-lg font-bold text-slate-950">
            Danh sách món đã ăn ngày D-1
          </h3>
        </div>
        {yesterdayEntries.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            Chưa có nhật ký món ăn cho ngày {formatDate(yesterday)}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tên món</th>
                  <th className="px-5 py-3">Lượng ăn</th>
                  <th className="px-5 py-3">Bữa ăn</th>
                  <th className="px-5 py-3">Calories</th>
                  <th className="px-5 py-3">Carb</th>
                  <th className="px-5 py-3">Fat</th>
                  <th className="px-5 py-3">Protein</th>
                  <th className="px-5 py-3">Fiber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {yesterdayEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      <span className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg"
                          aria-hidden="true"
                        >
                          {getFoodIcon(entry.foodIcon)}
                        </span>
                        <span>{entry.foodName}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {formatNumber(entry.amount ?? 0)} {entry.unit ?? ""}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{entry.meal}</td>
                    <td className="px-5 py-3">{formatNumber(entry.calories ?? 0)}</td>
                    <td className="px-5 py-3">{formatNumber(entry.carb ?? 0)}</td>
                    <td className="px-5 py-3">{formatNumber(entry.fat ?? 0)}</td>
                    <td className="px-5 py-3">{formatNumber(entry.protein ?? 0)}</td>
                    <td className="px-5 py-3">{formatNumber(entry.fiber ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4">
          <form
            className="w-full max-w-2xl rounded-lg bg-white p-5 shadow-soft"
            onSubmit={handleSave}
            noValidate
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-teal-700">Hồ sơ</p>
                <h3 className="text-xl font-bold text-slate-950">
                  Cập nhật thông tin
                </h3>
              </div>
              <button
                type="button"
                title="Đóng"
                className="icon-button"
                onClick={() => setIsEditing(false)}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="field-label">Tên</span>
                <input
                  className="field-input"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
                {errors.name && <p className="field-error">{errors.name}</p>}
              </label>

              <label className="block">
                <span className="field-label">Cân nặng hiện tại, kg</span>
                <input
                  className="field-input"
                  min="0"
                  step="0.1"
                  type="number"
                  value={form.currentWeightKg}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      currentWeightKg: event.target.value,
                    }))
                  }
                />
                {errors.currentWeightKg && (
                  <p className="field-error">{errors.currentWeightKg}</p>
                )}
              </label>

              <label className="block">
                <span className="field-label">Chiều cao hiện tại, cm</span>
                <input
                  className="field-input"
                  min="0"
                  step="0.1"
                  type="number"
                  value={form.currentHeightCm}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      currentHeightCm: event.target.value,
                    }))
                  }
                />
                {errors.currentHeightCm && (
                  <p className="field-error">{errors.currentHeightCm}</p>
                )}
              </label>

              <label className="block">
                <span className="field-label">Lượng mỡ, %</span>
                <input
                  className="field-input"
                  min="0"
                  max="100"
                  step="0.1"
                  type="number"
                  value={form.currentBodyFatPercent}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      currentBodyFatPercent: event.target.value,
                    }))
                  }
                />
                {errors.currentBodyFatPercent && (
                  <p className="field-error">
                    {errors.currentBodyFatPercent}
                  </p>
                )}
              </label>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIsEditing(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Hủy
              </button>
              <button type="submit" className="primary-button">
                <Save className="h-4 w-4" aria-hidden="true" />
                Lưu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
