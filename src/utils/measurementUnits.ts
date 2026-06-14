import type { MeasurementUnit } from "../types";
import { createId } from "./calculations";

export const DEFAULT_MEASUREMENT_UNITS: MeasurementUnit[] = [
  { id: "unit_g", label: "g", grams: 1 },
];

const LEGACY_DEFAULT_MEASUREMENT_UNITS: MeasurementUnit[] = [
  { id: "unit_g", label: "g", grams: 1 },
  { id: "unit_kg", label: "kg", grams: 1000 },
  { id: "unit_piece", label: "quả", grams: 100 },
  { id: "unit_tbsp", label: "tbsp", grams: 15 },
  { id: "unit_ml", label: "ml", grams: 1 },
  { id: "unit_l", label: "l", grams: 1000 },
];

export function createMeasurementUnit(
  label = "",
  grams = 1,
): MeasurementUnit {
  return {
    id: createId("unit"),
    label,
    grams,
  };
}

export function normalizeMeasurementUnits(
  units?: MeasurementUnit[],
): MeasurementUnit[] {
  if (!units || units.length === 0) {
    return DEFAULT_MEASUREMENT_UNITS;
  }

  const normalizedUnits = units
    .map((unit) => ({
      id: unit.id || createId("unit"),
      label: unit.label?.trim() ?? "",
      grams: Number(unit.grams),
    }))
    .filter((unit) => unit.label && Number.isFinite(unit.grams) && unit.grams > 0);

  if (isLegacyDefaultUnitSet(normalizedUnits)) {
    return DEFAULT_MEASUREMENT_UNITS;
  }

  return normalizedUnits.length > 0
    ? normalizedUnits
    : DEFAULT_MEASUREMENT_UNITS;
}

function isLegacyDefaultUnitSet(units: MeasurementUnit[]): boolean {
  if (units.length !== LEGACY_DEFAULT_MEASUREMENT_UNITS.length) {
    return false;
  }

  return LEGACY_DEFAULT_MEASUREMENT_UNITS.every((legacyUnit) =>
    units.some(
      (unit) => unit.label === legacyUnit.label && unit.grams === legacyUnit.grams,
    ),
  );
}
