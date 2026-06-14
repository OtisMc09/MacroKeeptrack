import { FormEvent, useState } from "react";
import Pencil from "lucide-react/dist/esm/icons/pencil.js";
import Plus from "lucide-react/dist/esm/icons/plus.js";
import Save from "lucide-react/dist/esm/icons/save.js";
import Trash2 from "lucide-react/dist/esm/icons/trash-2.js";
import X from "lucide-react/dist/esm/icons/x.js";
import type { FoodItem, MeasurementUnit } from "../types";
import { createId, formatNumber } from "../utils/calculations";
import {
  DEFAULT_FOOD_ICON,
  FOOD_ICON_OPTIONS,
  getFoodIcon,
} from "../utils/foodIcons";
import {
  createMeasurementUnit,
  normalizeMeasurementUnits,
} from "../utils/measurementUnits";

interface FoodManagerPageProps {
  foodItems: FoodItem[];
  onAddFood: (food: FoodItem) => void;
  onUpdateFood: (food: FoodItem) => void;
  onDeleteFood: (foodId: string) => void;
  onToast: (message: string) => void;
}

interface FoodForm {
  name: string;
  icon: string;
  caloriesPer100g: string;
  carbPer100g: string;
  fatPer100g: string;
  proteinPer100g: string;
  fiberPer100g: string;
  units: MeasurementUnit[];
}

type FoodErrors = Partial<Record<keyof Omit<FoodForm, "units">, string>> & {
  units?: string;
};
type MacroFieldKey = Exclude<keyof FoodForm, "name" | "icon" | "units">;

const emptyForm: FoodForm = {
  name: "",
  icon: DEFAULT_FOOD_ICON,
  caloriesPer100g: "",
  carbPer100g: "",
  fatPer100g: "",
  proteinPer100g: "",
  fiberPer100g: "",
  units: normalizeMeasurementUnits(),
};

const macroFields: Array<{
  key: MacroFieldKey;
  label: string;
}> = [
  { key: "caloriesPer100g", label: "Calories trên 100g" },
  { key: "carbPer100g", label: "Carb trên 100g" },
  { key: "fatPer100g", label: "Fat trên 100g" },
  { key: "proteinPer100g", label: "Protein trên 100g" },
  { key: "fiberPer100g", label: "Fiber trên 100g" },
];

function createFormFromFood(food: FoodItem): FoodForm {
  return {
    name: food.name,
    icon: getFoodIcon(food.icon),
    caloriesPer100g: String(food.caloriesPer100g),
    carbPer100g: String(food.carbPer100g),
    fatPer100g: String(food.fatPer100g),
    proteinPer100g: String(food.proteinPer100g),
    fiberPer100g: String(food.fiberPer100g),
    units: normalizeMeasurementUnits(food.units),
  };
}

export default function FoodManagerPage({
  foodItems,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  onToast,
}: FoodManagerPageProps) {
  const [form, setForm] = useState<FoodForm>(emptyForm);
  const [errors, setErrors] = useState<FoodErrors>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingFood = foodItems.find((food) => food.id === editingId);

  function validate(): FoodErrors {
    const nextErrors: FoodErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = "Tên món ăn bắt buộc nhập";
    }

    macroFields.forEach((field) => {
      const rawValue = form[field.key];
      const value = Number(rawValue);

      if (rawValue === "" || Number.isNaN(value)) {
        nextErrors[field.key] = "Trường này bắt buộc nhập";
        return;
      }

      if (value < 0) {
        nextErrors[field.key] = "Giá trị không được âm";
      }
    });

    const validUnits = form.units.filter(
      (unit) =>
        unit.label.trim() &&
        Number.isFinite(Number(unit.grams)) &&
        Number(unit.grams) > 0,
    );

    if (validUnits.length === 0) {
      nextErrors.units = "Cần ít nhất một đơn vị đo hợp lệ";
    }

    setErrors(nextErrors);
    return nextErrors;
  }

  function resetForm() {
    setForm(emptyForm);
    setErrors({});
    setEditingId(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (Object.keys(validate()).length > 0) {
      return;
    }

    const now = new Date().toISOString();
    const payload = {
      name: form.name.trim(),
      icon: getFoodIcon(form.icon),
      caloriesPer100g: Number(form.caloriesPer100g),
      carbPer100g: Number(form.carbPer100g),
      fatPer100g: Number(form.fatPer100g),
      proteinPer100g: Number(form.proteinPer100g),
      fiberPer100g: Number(form.fiberPer100g),
      units: normalizeMeasurementUnits(form.units),
    };

    if (editingFood) {
      onUpdateFood({
        ...editingFood,
        ...payload,
        updatedAt: now,
      });
      onToast("Đã lưu món ăn");
    } else {
      onAddFood({
        id: createId("food"),
        ...payload,
        createdAt: now,
        updatedAt: now,
      });
      onToast("Đã thêm món ăn");
    }

    resetForm();
  }

  function startEdit(food: FoodItem) {
    setEditingId(food.id);
    setForm(createFormFromFood(food));
    setErrors({});
  }

  function handleDelete(food: FoodItem) {
    if (!window.confirm(`Xoá món "${food.name}"?`)) {
      return;
    }

    onDeleteFood(food.id);
    onToast("Đã xoá món ăn");
  }

  function updateUnit(
    unitId: string,
    field: keyof Omit<MeasurementUnit, "id">,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      units: current.units.map((unit) =>
        unit.id === unitId
          ? {
              ...unit,
              [field]: field === "grams" ? Number(value) : value,
            }
          : unit,
      ),
    }));
  }

  function addUnit() {
    setForm((current) => ({
      ...current,
      units: [...current.units, createMeasurementUnit()],
    }));
  }

  function removeUnit(unitId: string) {
    setForm((current) => ({
      ...current,
      units:
        current.units.length > 1
          ? current.units.filter((unit) => unit.id !== unitId)
          : current.units,
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-teal-700">Thêm món ăn</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-950">
          Quản lý món ăn
        </h2>
      </div>

      <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <form className="app-card p-5" onSubmit={handleSubmit} noValidate>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                {editingId ? "Đang sửa" : "Món mới"}
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-950">
                {editingId ? "Cập nhật món ăn" : "Thêm món tùy biến"}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                title="Hủy sửa"
                className="icon-button"
                onClick={resetForm}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mt-5 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
              <label className="block">
                <span className="field-label">Icon</span>
                <select
                  className="field-input text-base"
                  value={form.icon}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      icon: event.target.value,
                    }))
                  }
                >
                  {FOOD_ICON_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value} {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="field-label">Tên món ăn</span>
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {macroFields.map((field) => (
                <label key={field.key} className="block">
                  <span className="field-label">{field.label}</span>
                  <input
                    className="field-input"
                    min="0"
                    step="0.1"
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

            <div className="rounded-lg border border-slate-200 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">Đơn vị đo</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    Nhập số gram tương đương cho mỗi đơn vị.
                  </p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={addUnit}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Thêm đơn vị
                </button>
              </div>

              <div className="mt-4 grid gap-3">
                {form.units.map((unit) => (
                  <div
                    key={unit.id}
                    className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <label className="block">
                      <span className="field-label">Tên đơn vị</span>
                      <input
                        className="field-input"
                        value={unit.label}
                        onChange={(event) =>
                          updateUnit(unit.id, "label", event.target.value)
                        }
                        placeholder="g, quả, chén..."
                      />
                    </label>

                    <label className="block">
                      <span className="field-label">Gram / đơn vị</span>
                      <input
                        className="field-input"
                        min="0.1"
                        step="0.1"
                        type="number"
                        value={String(unit.grams)}
                        onChange={(event) =>
                          updateUnit(unit.id, "grams", event.target.value)
                        }
                      />
                    </label>

                    <div className="flex items-end">
                      <button
                        type="button"
                        title="Xoá đơn vị"
                        className="danger-button h-10 px-2"
                        disabled={form.units.length <= 1}
                        onClick={() => removeUnit(unit.id)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {errors.units && <p className="field-error">{errors.units}</p>}
            </div>
          </div>

          <button type="submit" className="primary-button mt-5 w-full">
            {editingId ? (
              <Save className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {editingId ? "Lưu món" : "Thêm món"}
          </button>
        </form>

        <div className="app-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-lg font-bold text-slate-950">
              Danh sách món ăn đã thêm
            </h3>
          </div>

          {foodItems.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Chưa có món ăn nào.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Tên món</th>
                    <th className="px-5 py-3">Calories</th>
                    <th className="px-5 py-3">Carb</th>
                    <th className="px-5 py-3">Fat</th>
                    <th className="px-5 py-3">Protein</th>
                    <th className="px-5 py-3">Fiber</th>
                    <th className="px-5 py-3">Đơn vị đo</th>
                    <th className="px-5 py-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {foodItems.map((food) => (
                    <tr key={food.id}>
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        <span className="flex items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg"
                            aria-hidden="true"
                          >
                            {getFoodIcon(food.icon)}
                          </span>
                          <span>{food.name}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {formatNumber(food.caloriesPer100g)}
                      </td>
                      <td className="px-5 py-3">
                        {formatNumber(food.carbPer100g)}
                      </td>
                      <td className="px-5 py-3">
                        {formatNumber(food.fatPer100g)}
                      </td>
                      <td className="px-5 py-3">
                        {formatNumber(food.proteinPer100g)}
                      </td>
                      <td className="px-5 py-3">
                        {formatNumber(food.fiberPer100g)}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {normalizeMeasurementUnits(food.units)
                          .map((unit) => `${unit.label}=${formatNumber(unit.grams)}g`)
                          .join(", ")}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            title="Sửa món"
                            className="secondary-button px-2"
                            onClick={() => startEdit(food)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            title="Xoá món"
                            className="danger-button px-2"
                            onClick={() => handleDelete(food)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
