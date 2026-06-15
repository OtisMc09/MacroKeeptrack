import {
  calculateFoodLogEntry,
  createId,
  getLocalDateKey,
  normalizeFoodLogEntry,
  roundTo,
} from "../src/utils/calculations.js";
import { normalizeMeasurementUnits } from "../src/utils/measurementUnits.js";
import type {
  FitnessGoalResult,
  FoodItem,
  FoodLogEntry,
  FoodLogItem,
  MealType,
  MeasurementUnit,
} from "../src/types.js";
import { db } from "./db.js";

const TELEGRAM_API = "https://api.telegram.org";
type MealKey = keyof typeof MEAL_LABELS;

interface ParsedQuickLog {
  mealType: MealKey;
  mealLabel: string;
  selectionText: string;
}

interface ParsedFoodSelection {
  rawText: string;
  food: FoodItem;
  quantity: number;
  unit: MeasurementUnit;
}

interface FoodSelectionError {
  rawText: string;
  message: string;
}

function normalizeLookupText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const MEAL_LABELS = {
  breakfast: "Sáng",
  lunch: "Trưa",
  dinner: "Tối",
  snack: "Phụ",
} as const;

function normalizeMealType(raw: string): keyof typeof MEAL_LABELS | null {
  const value = raw.trim().toLowerCase();
  if (value === "breakfast" || value === "sáng") return "breakfast";
  if (value === "lunch" || value === "trưa") return "lunch";
  if (value === "dinner" || value === "tối") return "dinner";
  if (value === "snack" || value === "phụ") return "snack";
  return null;
}

function mapMealLabel(mealType: string): string {
  return MEAL_LABELS[mealType as keyof typeof MEAL_LABELS] || mealType;
}

function getFoodCatalog(userId: string) {
  const rows = db.prepare("SELECT * FROM food_items WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
  return rows.map((row) => JSON.parse(row.payload) as any);
}

function normalizeTelegramMealType(raw: string): MealKey | null {
  const value = raw.trim().toLowerCase();
  const normalized = normalizeLookupText(raw);

  if (normalized === "breakfast" || normalized === "sang" || value === "sÃ¡ng") return "breakfast";
  if (normalized === "lunch" || normalized === "trua" || value === "trÆ°a") return "lunch";
  if (normalized === "dinner" || normalized === "toi" || value === "tá»‘i") return "dinner";
  if (normalized === "snack" || normalized === "phu" || value === "phá»¥") return "snack";
  return null;
}

function getFoodUnits(food: FoodItem): MeasurementUnit[] {
  return normalizeMeasurementUnits(food.units);
}

function getDefaultUnit(food: FoodItem): MeasurementUnit {
  return getFoodUnits(food)[0];
}

function formatFoodUnits(food: FoodItem): string {
  return getFoodUnits(food).map((unit) => unit.label).join(", ");
}

function findUnit(food: FoodItem, rawUnit: string): MeasurementUnit | null {
  const normalizedUnit = normalizeLookupText(rawUnit);
  return getFoodUnits(food).find((unit) => normalizeLookupText(unit.label) === normalizedUnit) ?? null;
}

function parseQuantity(value: string): number | null {
  const quantity = Number(value.replace(",", "."));
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null;
}

function formatQuantity(value: number): string {
  return Number.isInteger(value) ? String(value) : String(roundTo(value, 2));
}

function findExactFood(foods: FoodItem[], normalizedText: string): FoodItem | null {
  const numericIndex = Number(normalizedText);
  if (Number.isInteger(numericIndex) && numericIndex >= 1 && numericIndex <= foods.length) {
    return foods[numericIndex - 1];
  }

  return foods.find((food) => {
    const normalizedName = normalizeLookupText(food.name);
    const normalizedId = normalizeLookupText(food.id);
    return normalizedName === normalizedText || normalizedId === normalizedText;
  }) ?? null;
}

function parseFoodSelection(rawText: string, foods: FoodItem[]): ParsedFoodSelection | FoodSelectionError {
  const cleaned = rawText.replace(/\s+/g, " ").trim();
  const normalized = normalizeLookupText(cleaned);

  if (!normalized) {
    return {
      rawText,
      message: "Mục này đang trống.",
    };
  }

  const exactFood = findExactFood(foods, normalized);
  if (exactFood) {
    return {
      rawText: cleaned,
      food: exactFood,
      quantity: 1,
      unit: getDefaultUnit(exactFood),
    };
  }

  const sortedFoods = [...foods].sort(
    (left, right) => normalizeLookupText(right.name).length - normalizeLookupText(left.name).length,
  );

  for (const food of sortedFoods) {
    const normalizedName = normalizeLookupText(food.name);
    if (!normalized.startsWith(`${normalizedName} `)) {
      continue;
    }

    const remainder = normalized.slice(normalizedName.length).trim();
    const quantityMatch = remainder.match(/^(\d+(?:[.,]\d+)?)(?:\s+(.+))?$/);

    if (!quantityMatch) {
      return {
        rawText: cleaned,
        message: `Không đọc được lượng ăn. Ví dụ: ${food.name} 1 ${getDefaultUnit(food).label}.`,
      };
    }

    const quantity = parseQuantity(quantityMatch[1]);
    if (!quantity) {
      return {
        rawText: cleaned,
        message: "Số lượng phải lớn hơn 0.",
      };
    }

    const rawUnit = quantityMatch[2]?.trim();
    if (!rawUnit) {
      return {
        rawText: cleaned,
        food,
        quantity,
        unit: getDefaultUnit(food),
      };
    }

    const unit = findUnit(food, rawUnit);
    if (!unit) {
      return {
        rawText: cleaned,
        message: `Đơn vị "${rawUnit}" không có cho món ${food.name}. Đơn vị hợp lệ: ${formatFoodUnits(food)}.`,
      };
    }

    return {
      rawText: cleaned,
      food,
      quantity,
      unit,
    };
  }

  return {
    rawText: cleaned,
    message: "Không tìm thấy món này trong danh sách. Dùng /foods để xem danh sách món.",
  };
}

function parseTelegramQuickLog(text: string): ParsedQuickLog | null {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const separatorIndex = cleaned.indexOf(":");
  if (separatorIndex <= 0 || separatorIndex === cleaned.length - 1) {
    return null;
  }

  const mealType = normalizeTelegramMealType(cleaned.slice(0, separatorIndex));
  if (!mealType) {
    return null;
  }

  return {
    mealType,
    mealLabel: mapMealLabel(mealType),
    selectionText: cleaned.slice(separatorIndex + 1).trim(),
  };
}

export function parseTelegramFoodLogText(text: string, foods: FoodItem[]) {
  const quick = parseTelegramQuickLog(text);
  if (!quick) {
    return null;
  }

  return {
    quick,
    selections: parseSelectionTokens(quick.selectionText).map((token) =>
      parseFoodSelection(token, foods),
    ),
  };
}

function findFoodByReference(userId: string, candidate: string) {
  const normalized = candidate.trim().toLowerCase();
  return getFoodCatalog(userId).find((food) => {
    const idMatch = food.id.toLowerCase() === normalized;
    const nameMatch = food.name.toLowerCase().includes(normalized);
    return idMatch || nameMatch;
  });
}

function parseQuickLog(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const mealMatch = cleaned.match(/^(breakfast|lunch|dinner|snack|sáng|trưa|tối|phụ)\s*:\s*(.+)$/i);
  if (!mealMatch) {
    return null;
  }

  const mealType = normalizeMealType(mealMatch[1]);
  if (!mealType) {
    return null;
  }

  return {
    mealType,
    mealLabel: mapMealLabel(mealType),
    selectionText: mealMatch[2].trim(),
  };
}

function parseSelectionTokens(selectionText: string) {
  return selectionText
    .split(/[,]/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function parseQuantityMap(tokens: string[]) {
  const map = new Map<string, number>();
  for (const token of tokens) {
    const quantityMatch = token.match(/^(\d+(?:\.\d+)?)\s*x\s*(.+)$/i);
    if (quantityMatch) {
      map.set(quantityMatch[2].trim().toLowerCase(), Number(quantityMatch[1]));
      continue;
    }
    map.set(token.toLowerCase(), 1);
  }
  return map;
}

function ensureUserRecord(account: string, password: string) {
  const existing = db.prepare("SELECT * FROM users WHERE account = ?").get(account) as any;
  if (existing) {
    if (existing.password !== password) {
      return null;
    }
    return existing;
  }

  const now = new Date().toISOString();
  const user = {
    id: createId("user"),
    account,
    password,
    remember: 1,
    createdAt: now,
    lastLoginAt: now,
  };

  db.prepare("INSERT INTO users (id, account, password, remember, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    user.id,
    user.account,
    user.password,
    user.remember,
    user.createdAt,
    user.lastLoginAt,
  );

  db.prepare("INSERT INTO user_profiles (user_id, name, current_weight_kg, current_height_cm, current_body_fat_percent, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    user.id,
    account,
    65,
    170,
    20,
    now,
  );

  return user;
}

function getLinkedUser(chatId: string) {
  const link = db.prepare("SELECT * FROM telegram_links WHERE chat_id = ?").get(chatId) as any;
  if (!link) {
    return null;
  }

  return db.prepare("SELECT * FROM users WHERE id = ?").get(link.user_id) as any;
}

function insertTelegramLink(chatId: string, userId: string, username?: string) {
  const now = new Date().toISOString();
  db.prepare("INSERT INTO telegram_links (chat_id, user_id, username, created_at, last_used_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(chat_id) DO UPDATE SET user_id=excluded.user_id, username=excluded.username, last_used_at=excluded.last_used_at").run(chatId, userId, username || null, now, now);
}

function saveFoodLog(userId: string, entry: any) {
  const now = new Date().toISOString();
  const payload = normalizeFoodLogEntry({
    ...entry,
    userId,
    source: "telegram",
    createdAt: now,
    updatedAt: now,
  });

  db.prepare("INSERT INTO food_logs (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)").run(payload.id, userId, JSON.stringify(payload), now);
  return payload;
}

function getTodayLogs(userId: string) {
  const today = getLocalDateKey();
  const rows = db.prepare("SELECT * FROM food_logs WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
  return rows
    .map((row) => {
      try {
        return normalizeFoodLogEntry(JSON.parse(row.payload));
      } catch (error) {
        console.error("Unable to parse food log payload", error);
        return null;
      }
    })
    .filter((entry): entry is FoodLogEntry => entry !== null && entry.date === today);
}

function deleteLatestLog(userId: string) {
  const row = db.prepare("SELECT * FROM food_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 1").get(userId) as any;
  if (!row) {
    return null;
  }
  db.prepare("DELETE FROM food_logs WHERE id = ? AND user_id = ?").run(row.id, userId);
  return JSON.parse(row.payload);
}

async function telegramRequest(method: string, body?: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not set");
  }

  const response = await fetch(`${TELEGRAM_API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });

  if (!response.ok) {
    throw new Error(`Telegram API request failed: ${response.status}`);
  }

  return response.json();
}

async function sendMessage(chatId: number, text: string) {
  await telegramRequest("sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
}

function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isParsedFoodSelection(selection: ParsedFoodSelection | FoodSelectionError): selection is ParsedFoodSelection {
  return "food" in selection;
}

function formatNutrition(value: number): string {
  return formatQuantity(roundTo(value, 1));
}

function summarizeFoodLogs(entries: FoodLogEntry[]) {
  return entries.reduce(
    (summary, entry) => ({
      calories: summary.calories + (Number(entry.calories) || 0),
      carb: summary.carb + (Number(entry.carb) || 0),
      fat: summary.fat + (Number(entry.fat) || 0),
      protein: summary.protein + (Number(entry.protein) || 0),
    }),
    { calories: 0, carb: 0, fat: 0, protein: 0 },
  );
}

interface DailyStatusFoodItem {
  mealLabel: string;
  foodName: string;
  quantity: number;
  unit?: string;
  calories: number;
  carb: number;
  fat: number;
  protein: number;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatStatusNumber(value: number, fractionDigits = 1): string {
  return formatQuantity(roundTo(value, fractionDigits));
}

function formatCalories(value: number): string {
  return formatStatusNumber(value, 0);
}

function formatBalance(consumed: number, target: number, unit: string, fractionDigits = 1): string {
  const remaining = target - consumed;
  const amount = formatStatusNumber(Math.abs(remaining), fractionDigits);
  return remaining >= 0 ? `còn ${amount}${unit}` : `vượt ${amount}${unit}`;
}

function formatCaloriesBalance(consumed: number, target: number): string {
  const remaining = target - consumed;
  const amount = formatCalories(Math.abs(remaining));
  return remaining >= 0 ? `Còn lại: ${amount} kcal` : `Đã vượt: ${amount} kcal`;
}

function getTelegramCommand(text: string): string {
  const command = text.trim().split(/\s+/)[0] || "";
  return command.split("@")[0].toLowerCase();
}

function isMacroStatusCommand(text: string): boolean {
  return ["/status", "/today", "/macro", "/macros"].includes(getTelegramCommand(text));
}

function getFitnessGoal(userId: string): Partial<FitnessGoalResult> | null {
  const row = db.prepare("SELECT * FROM fitness_goals WHERE user_id = ?").get(userId) as any;
  if (!row) {
    return null;
  }

  try {
    return JSON.parse(row.payload) as Partial<FitnessGoalResult>;
  } catch (error) {
    console.error("Unable to parse fitness goal payload", error);
    return null;
  }
}

function getEntryMealLabel(entry: FoodLogEntry): string {
  const rawMeal = (entry as any).mealLabel ?? entry.meal ?? entry.mealType ?? "Bữa";
  if (typeof rawMeal !== "string") {
    return "Bữa";
  }

  const normalizedMealType = normalizeTelegramMealType(rawMeal);
  return normalizedMealType ? mapMealLabel(normalizedMealType) : rawMeal;
}

function getStatusFoodItems(entries: FoodLogEntry[]): DailyStatusFoodItem[] {
  return entries.flatMap((entry) => {
    const fallbackItems: FoodLogItem[] = [
      {
        foodId: entry.foodItemId,
        foodName: entry.foodName || entry.description || "Món ăn",
        quantity: toSafeNumber(entry.amount, 1),
        unit: entry.unit,
        calories: toSafeNumber(entry.calories),
        carb: toSafeNumber(entry.carb),
        fat: toSafeNumber(entry.fat),
        protein: toSafeNumber(entry.protein),
        fiber: toSafeNumber(entry.fiber),
      },
    ];
    const items = Array.isArray(entry.items) && entry.items.length > 0
      ? entry.items
      : fallbackItems;
    const mealLabel = getEntryMealLabel(entry);
    const hasSingleItem = items.length === 1;

    return items.map((item) => ({
      mealLabel,
      foodName: item.foodName || entry.foodName || entry.description || "Món ăn",
      quantity: toSafeNumber(item.quantity, toSafeNumber(entry.amount, 1)),
      unit: item.unit ?? entry.unit,
      calories: toSafeNumber(item.calories, hasSingleItem ? toSafeNumber(entry.calories) : 0),
      carb: toSafeNumber(item.carb, hasSingleItem ? toSafeNumber(entry.carb) : 0),
      fat: toSafeNumber(item.fat, hasSingleItem ? toSafeNumber(entry.fat) : 0),
      protein: toSafeNumber(item.protein, hasSingleItem ? toSafeNumber(entry.protein) : 0),
    }));
  });
}

function formatStatusItemQuantity(item: DailyStatusFoodItem): string {
  return item.unit
    ? `${formatQuantity(item.quantity)} ${item.unit}`
    : formatQuantity(item.quantity);
}

function appendFoodLogLines(lines: string[], entries: FoodLogEntry[]): void {
  const allItems = getStatusFoodItems(entries);
  if (allItems.length === 0) {
    lines.push("Hôm nay chưa có món ăn nào được ghi nhận.");
    return;
  }

  const visibleItems = allItems.slice(0, 20);
  const hiddenCount = allItems.length - visibleItems.length;
  const groupedItems = new Map<string, DailyStatusFoodItem[]>();
  for (const item of visibleItems) {
    const currentItems = groupedItems.get(item.mealLabel) ?? [];
    currentItems.push(item);
    groupedItems.set(item.mealLabel, currentItems);
  }

  const preferredMealOrder = [
    MEAL_LABELS.breakfast,
    MEAL_LABELS.lunch,
    MEAL_LABELS.dinner,
    MEAL_LABELS.snack,
  ];
  const orderedMealLabels = [
    ...preferredMealOrder.filter((mealLabel) => groupedItems.has(mealLabel)),
    ...Array.from(groupedItems.keys()).filter((mealLabel) => !preferredMealOrder.includes(mealLabel as any)),
  ];

  lines.push("🍽️ Đã ăn hôm nay:");
  for (const mealLabel of orderedMealLabels) {
    lines.push("");
    lines.push(escapeTelegramHtml(mealLabel));
    for (const item of groupedItems.get(mealLabel) ?? []) {
      lines.push(
        `- ${escapeTelegramHtml(item.foodName)} - ${escapeTelegramHtml(formatStatusItemQuantity(item))} - ${formatCalories(item.calories)} kcal (P ${formatNutrition(item.protein)}g, C ${formatNutrition(item.carb)}g, F ${formatNutrition(item.fat)}g)`,
      );
    }
  }

  if (hiddenCount > 0) {
    lines.push("");
    lines.push(`...và ${hiddenCount} món khác`);
  }
}

function buildDailyMacroStatusMessage(userId: string): string {
  const logs = getTodayLogs(userId);
  const goal = getFitnessGoal(userId);
  const summary = summarizeFoodLogs(logs);
  const lines: string[] = ["📊 Macro hôm nay"];

  if (goal) {
    const targetCalories = toSafeNumber(goal.caloriesIn);
    const targetProtein = toSafeNumber(goal.proteinGrams);
    const targetCarb = toSafeNumber(goal.carbGrams);
    const targetFat = toSafeNumber(goal.fatGrams);

    lines.push(`Calories: ${formatCalories(summary.calories)} / ${formatCalories(targetCalories)} kcal`);
    lines.push(formatCaloriesBalance(summary.calories, targetCalories));
    lines.push(`Protein: ${formatNutrition(summary.protein)} / ${formatNutrition(targetProtein)}g - ${formatBalance(summary.protein, targetProtein, "g")}`);
    lines.push(`Carbs: ${formatNutrition(summary.carb)} / ${formatNutrition(targetCarb)}g - ${formatBalance(summary.carb, targetCarb, "g")}`);
    lines.push(`Fat: ${formatNutrition(summary.fat)} / ${formatNutrition(targetFat)}g - ${formatBalance(summary.fat, targetFat, "g")}`);
  } else {
    lines.push(`Calories đã tiêu thụ: ${formatCalories(summary.calories)} kcal`);
    lines.push(`Protein: ${formatNutrition(summary.protein)}g`);
    lines.push(`Carbs: ${formatNutrition(summary.carb)}g`);
    lines.push(`Fat: ${formatNutrition(summary.fat)}g`);
    lines.push("");
    lines.push("Bạn chưa thiết lập mục tiêu macro. Hãy thiết lập trong webapp trước để xem phần còn lại.");
  }

  lines.push("");
  appendFoodLogLines(lines, logs);
  return lines.join("\n");
}

function getTelegramSyntaxHelp(): string {
  return [
    "Cú pháp không đúng. Ví dụ:",
    "Sáng: cơm gà 1 phần",
    "Trưa: cơm gà 1 phần, trứng luộc 2 quả, sữa 250 ml",
    "",
    "Nếu không nhập lượng, bot sẽ dùng 1 đơn vị mặc định của món.",
    "Dùng /foods để xem món và đơn vị hợp lệ.",
  ].join("\n");
}

function createTelegramFoodLog(
  userId: string,
  mealLabel: string,
  mealType: string,
  selection: ParsedFoodSelection,
): FoodLogEntry {
  const entry = calculateFoodLogEntry(
    selection.food,
    getLocalDateKey(),
    selection.quantity,
    selection.unit.label,
    selection.unit.grams,
    mealLabel as MealType,
  );
  const description = `${selection.food.name} ${formatQuantity(selection.quantity)} ${selection.unit.label}`;

  return saveFoodLog(userId, {
    ...entry,
    mealType,
    description,
    foodName: selection.food.name,
  });
}

export async function handleTelegramUpdate(update: any) {
  const message = update.message || update.edited_message;
  if (!message || !message.chat || !message.text) {
    return;
  }

  const chatId = String(message.chat.id);
  const text = message.text.trim();

  if (text.startsWith("/start")) {
    await sendMessage(message.chat.id, "Hi! Chỉ ghi nhận món ăn đã có trong danh sách của bạn.\n\n1) Liên kết tài khoản: /link <account> <password>\n2) Xem món ăn: /foods\n3) Ghi nhận nhanh: /log\n\nVí dụ:\n- lunch: 1,3\n- dinner: trứng gà, chuối\n\nNếu món chưa có trong danh sách, bot sẽ từ chối.");
    return;
  }

  if (text.startsWith("/help")) {
    await sendMessage(message.chat.id, "Cách dùng:\n- /foods → xem danh sách món ăn\n- /status → xem macro hôm nay\n- /log → hướng dẫn ghi nhận\n- Sáng: cơm gà 1 phần\n- Trưa: cơm gà 1 phần, trứng luộc 2 quả, sữa 250 ml\n\nNếu món không có trong danh sách, bot sẽ báo lỗi.");
    return;
  }

  if (text.startsWith("/log")) {
    await sendMessage(message.chat.id, [
      "Cách ghi nhận bằng Telegram:",
      "Sáng: cơm gà 1 phần",
      "Trưa: cơm gà 1 phần, trứng luộc 2 quả, sữa 250 ml",
      "Tối: cơm gà",
      "",
      "Tên bữa hỗ trợ: Sáng, Trưa, Tối, Phụ hoặc breakfast/lunch/dinner/snack.",
      "Dùng /foods để xem đơn vị hợp lệ của từng món.",
    ].join("\n"));
    return;
  }

  if (text.startsWith("/link ")) {
    const parts = text.split(/\s+/);
    const account = parts[1];
    const password = parts.slice(2).join(" ");
    if (!account || !password) {
      await sendMessage(message.chat.id, "Use: /link <account> <password>");
      return;
    }

    const user = ensureUserRecord(account, password);
    if (!user) {
      await sendMessage(message.chat.id, "Account found but the password is incorrect. Please try again.");
      return;
    }

    insertTelegramLink(chatId, user.id, message.from?.username);
    await sendMessage(message.chat.id, `Linked to account ${user.account}. You can now send food entries.`);
    return;
  }

  const linkedUser = getLinkedUser(chatId);
  if (!linkedUser) {
    await sendMessage(message.chat.id, "Please link your account first with /link <account> <password>.");
    return;
  }

  if (text.startsWith("/foods")) {
    const foods = getFoodCatalog(linkedUser.id);
    if (foods.length === 0) {
      await sendMessage(message.chat.id, "Bạn chưa có món ăn nào. Hãy thêm món ăn trên Web App trước.");
      return;
    }

    const lines = foods.map((food, index) =>
      `${index + 1}. ${escapeTelegramHtml(food.name)} - đơn vị: ${escapeTelegramHtml(formatFoodUnits(food))} - ${Math.round(food.caloriesPer100g)} kcal/100g`,
    );
    await sendMessage(message.chat.id, `Danh sách món ăn hiện có:\n${lines.join("\n")}`);
    return;
  }

  if (isMacroStatusCommand(text)) {
    await sendMessage(message.chat.id, buildDailyMacroStatusMessage(linkedUser.id));
    return;
  }

  if (text.startsWith("/delete_last")) {
    const deleted = deleteLatestLog(linkedUser.id);
    if (!deleted) {
      await sendMessage(message.chat.id, "No log to delete yet.");
      return;
    }
    await sendMessage(message.chat.id, `Deleted the latest entry: ${deleted.description}`);
    return;
  }

  if (text.startsWith("/summary")) {
    const logs = getTodayLogs(linkedUser.id);
    const totalCalories = logs.reduce((sum, entry) => sum + (Number(entry.calories) || 0), 0);
    const count = logs.length;
    await sendMessage(message.chat.id, `Today's summary: ${count} entries, ${totalCalories} kcal total.`);
    return;
  }

  const foodsForParsedLog = getFoodCatalog(linkedUser.id);
  if (foodsForParsedLog.length === 0) {
    await sendMessage(message.chat.id, "Bạn chưa có món ăn nào. Hãy thêm món ăn trên Web App trước.");
    return;
  }

  const parsedLog = parseTelegramFoodLogText(text, foodsForParsedLog);
  if (!parsedLog) {
    await sendMessage(message.chat.id, getTelegramSyntaxHelp());
    return;
  }

  try {
    const savedSelections = parsedLog.selections
      .filter(isParsedFoodSelection)
      .map((selection) => ({
        selection,
        entry: createTelegramFoodLog(
          linkedUser.id,
          parsedLog.quick.mealLabel,
          parsedLog.quick.mealType,
          selection,
        ),
      }));
    const failedSelections = parsedLog.selections.filter(
      (selection): selection is FoodSelectionError => !isParsedFoodSelection(selection),
    );

    const responseLines: string[] = [];

    if (savedSelections.length > 0) {
      const totals = summarizeFoodLogs(savedSelections.map((item) => item.entry));
      responseLines.push(`Đã lưu vào nhật ký ✅`);
      responseLines.push(`Bữa ${escapeTelegramHtml(parsedLog.quick.mealLabel)}:`);
      responseLines.push(
        ...savedSelections.map(({ selection, entry }) =>
          `- ${escapeTelegramHtml(selection.food.name)} ${formatQuantity(selection.quantity)} ${escapeTelegramHtml(selection.unit.label)} (${Math.round(entry.calories)} kcal, P ${formatNutrition(entry.protein)}g, C ${formatNutrition(entry.carb)}g, F ${formatNutrition(entry.fat)}g)`,
        ),
      );
      responseLines.push("");
      responseLines.push(
        `Tổng: ${Math.round(totals.calories)} kcal | Protein ${formatNutrition(totals.protein)}g | Carb ${formatNutrition(totals.carb)}g | Fat ${formatNutrition(totals.fat)}g`,
      );
    }

    if (failedSelections.length > 0) {
      if (responseLines.length > 0) {
        responseLines.push("");
      }
      responseLines.push("Chưa lưu được:");
      responseLines.push(
        ...failedSelections.map((item) =>
          `- ${escapeTelegramHtml(item.rawText)}: ${escapeTelegramHtml(item.message)}`,
        ),
      );
    }

    await sendMessage(message.chat.id, responseLines.join("\n"));
  } catch (error) {
    console.error("Telegram save failed", error);
    await sendMessage(message.chat.id, "I could not save that entry right now. Please try again.");
  }
  return;

  /*
  const quick = parseQuickLog(text);
  if (!quick) {
    await sendMessage(message.chat.id, "Cú pháp không đúng. Ví dụ:\n- lunch: 1,3\n- dinner: trứng gà, chuối\n\nHoặc dùng /foods để xem danh sách món ăn hiện có.");
    return;
  }

  try {
    const foods = getFoodCatalog(linkedUser.id);
    if (foods.length === 0) {
      await sendMessage(message.chat.id, "Bạn chưa có món ăn nào. Hãy thêm món ăn trên Web App trước.");
      return;
    }

    const tokens = parseSelectionTokens(quick.selectionText);
    const quantityMap = parseQuantityMap(tokens);
    const selectedFoods = Array.from(quantityMap.keys()).map((token) => {
      const found = findFoodByReference(linkedUser.id, token);
      return found ? { food: found, quantity: quantityMap.get(token) || 1 } : null;
    }).filter(Boolean) as Array<{ food: any; quantity: number }>;

    if (selectedFoods.length === 0 || selectedFoods.some((item) => !item.food)) {
      await sendMessage(message.chat.id, "Món ăn này chưa tồn tại trong danh sách của bạn. Vui lòng thêm món ăn trên Web App trước khi ghi nhận từ Telegram.");
      return;
    }

    const items: FoodLogItem[] = selectedFoods.map((item) => ({
      foodId: item.food.id,
      foodName: item.food.name,
      quantity: item.quantity,
      calories: Math.round(item.food.caloriesPer100g * item.quantity / 100),
    }));
    const totalCalories = items.reduce((sum, item) => sum + item.calories, 0);

    const entry = saveFoodLog(linkedUser.id, {
      id: createId("log"),
      date: getLocalDateKey(),
      meal: quick.mealLabel,
      mealType: quick.mealType,
      foodName: items.map((item) => `${item.foodName} x${item.quantity}`).join(", "),
      description: items.map((item) => `${item.foodName} x${item.quantity}`).join(", "),
      calories: totalCalories,
      carb: 0,
      fat: 0,
      protein: 0,
      fiber: 0,
      items,
      totalCalories,
      source: "telegram",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await sendMessage(message.chat.id, `Đã lưu vào nhật ký ✅\nBữa ${quick.mealLabel}:\n${items.map((item) => `- ${item.foodName} x${item.quantity} (${item.calories} kcal)`).join("\n")}\n\nTổng calories: ${totalCalories} kcal`);
  } catch (error) {
    console.error("Telegram save failed", error);
    await sendMessage(message.chat.id, "I could not save that entry right now. Please try again.");
  }
}

*/

}

export async function startTelegramPolling() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log("Telegram bot is disabled because TELEGRAM_BOT_TOKEN is not set.");
    return null;
  }

  let offset = 0;
  const poll = async () => {
    try {
      const response = await fetch(`${TELEGRAM_API}/bot${token}/getUpdates?offset=${offset}&timeout=10`, { method: "GET" });
      const data = await response.json() as any;
      if (!data.ok) {
        console.error("Telegram getUpdates failed", data);
        return;
      }

      for (const update of data.result || []) {
        offset = update.update_id + 1;
        await handleTelegramUpdate(update).catch((error) => console.error("Telegram update failed", error));
      }
    } catch (error) {
      console.error("Telegram polling error", error);
    }
  };

  await poll();
  const intervalId = setInterval(() => {
    void poll();
  }, 3000);

  console.log("Telegram bot polling started.");
  return () => clearInterval(intervalId);
}
