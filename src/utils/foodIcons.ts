export const DEFAULT_FOOD_ICON = "🍽️";

export const FOOD_ICON_OPTIONS = [
  { value: "🍚", label: "Cơm / ngũ cốc" },
  { value: "🍗", label: "Thịt / gà" },
  { value: "🥚", label: "Trứng" },
  { value: "🍠", label: "Khoai" },
  { value: "🍌", label: "Trái cây" },
  { value: "🍜", label: "Bún / mì" },
  { value: "🦐", label: "Tôm" },
  { value: "🥖", label: "Bánh mì" },
  { value: "☕", label: "Cà phê" },
  { value: "🧋", label: "Trà sữa" },
  { value: "🧀", label: "Phô mai" },
  { value: "🍰", label: "Bánh ngọt" },
  { value: "🥣", label: "Sữa chua / bát" },
  { value: "🥩", label: "Thịt đỏ" },
  { value: "🐟", label: "Cá" },
  { value: "🥦", label: "Rau" },
  { value: "🥛", label: "Sữa / đồ uống" },
  { value: "🥜", label: "Hạt" },
  { value: "🍽️", label: "Khác" },
] as const;

export function getFoodIcon(icon?: string): string {
  return icon?.trim() || DEFAULT_FOOD_ICON;
}

export function inferFoodIcon(foodName: string): string {
  const normalizedName = foodName.toLocaleLowerCase("vi-VN");

  if (normalizedName.includes("cơm")) {
    return "🍚";
  }

  if (normalizedName.includes("gà")) {
    return "🍗";
  }

  if (normalizedName.includes("trứng")) {
    return "🥚";
  }

  if (normalizedName.includes("khoai")) {
    return "🍠";
  }

  if (normalizedName.includes("chuối")) {
    return "🍌";
  }

  if (normalizedName.includes("trà sữa")) {
    return "🧋";
  }

  if (normalizedName.includes("cà phê") || normalizedName.includes("coffee")) {
    return "☕";
  }

  if (normalizedName.includes("bánh mì")) {
    return "🥖";
  }

  if (normalizedName.includes("bánh ngọt") || normalizedName.includes("bánh kem")) {
    return "🍰";
  }

  if (normalizedName.includes("phô mai") || normalizedName.includes("cheese")) {
    return "🧀";
  }

  if (normalizedName.includes("tôm")) {
    return "🦐";
  }

  if (normalizedName.includes("bún") || normalizedName.includes("mì")) {
    return "🍜";
  }

  if (normalizedName.includes("sữa") || normalizedName.includes("yogurt")) {
    return "🥣";
  }

  return DEFAULT_FOOD_ICON;
}
