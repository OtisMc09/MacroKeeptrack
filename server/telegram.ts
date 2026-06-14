import { createId, getLocalDateKey, normalizeFoodLogEntry } from "../src/utils/calculations.js";
import type { FoodEntry, FoodLogItem } from "../src/types.js";
import { db } from "./db.js";

const TELEGRAM_API = "https://api.telegram.org";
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
    .map((row) => JSON.parse(row.payload))
    .filter((entry) => entry.date === today);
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
    await sendMessage(message.chat.id, "Cách dùng:\n- /foods → xem danh sách món ăn\n- /log → hướng dẫn ghi nhận\n- lunch: 1,3 → ghi nhận bữa trưa bằng ID món\n- dinner: trứng gà, chuối → ghi nhận bằng tên món\n\nNếu món không có trong danh sách, bot sẽ báo lỗi.");
    return;
  }

  if (text.startsWith("/log")) {
    await sendMessage(message.chat.id, "Cách ghi nhận bằng Telegram:\n1. Chọn bữa ăn: breakfast / lunch / dinner / snack\n2. Chọn món từ /foods\n3. Gõ ví dụ: lunch: 1,3\n   hoặc dinner: trứng gà, chuối\n4. Bot sẽ kiểm tra món có tồn tại không trước khi lưu.");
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

    const lines = foods.map((food, index) => `${index + 1}. ${food.name} - ${Math.round(food.caloriesPer100g)} kcal`);
    await sendMessage(message.chat.id, `Danh sách món ăn hiện có:\n${lines.join("\n")}`);
    return;
  }

  if (text.startsWith("/today")) {
    const todayLogs = getTodayLogs(linkedUser.id);
    if (todayLogs.length === 0) {
      await sendMessage(message.chat.id, "No food logs for today yet.");
      return;
    }

    const lines = todayLogs.map((entry) => `• ${entry.mealLabel || entry.meal || "Bữa"}: ${entry.description} (${entry.calories || 0} kcal)`);
    await sendMessage(message.chat.id, `Today's food logs:\n${lines.join("\n")}`);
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
