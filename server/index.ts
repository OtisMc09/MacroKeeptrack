import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createId, normalizeFoodLogEntry } from "../src/utils/calculations.js";
import { db, initDb } from "./db.js";
import { handleTelegramUpdate, startTelegramPolling } from "./telegram.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

initDb();

const SAMPLE_FOODS = [
  {
    id: "sample_rice",
    name: "Cơm trắng",
    icon: "🍚",
    caloriesPer100g: 130,
    carbPer100g: 28.2,
    fatPer100g: 0.3,
    proteinPer100g: 2.7,
    fiberPer100g: 0.4,
    units: [{ id: "unit_g", label: "g", grams: 1 }],
    createdAt: "",
    updatedAt: "",
  },
  {
    id: "sample_chicken_breast",
    name: "Ức gà",
    icon: "🍗",
    caloriesPer100g: 165,
    carbPer100g: 0,
    fatPer100g: 3.6,
    proteinPer100g: 31,
    fiberPer100g: 0,
    units: [{ id: "unit_g", label: "g", grams: 1 }],
    createdAt: "",
    updatedAt: "",
  },
];

const SAMPLE_PORTFOLIO = [
  { id: "hold_aapl", symbol: "AAPL", name: "Apple", shares: 12.5, avgCost: 182.4, currentPrice: 191.2, currency: "USD", changePercent: 4.8 },
  { id: "hold_msft", symbol: "MSFT", name: "Microsoft", shares: 8, avgCost: 410.2, currentPrice: 423.6, currency: "USD", changePercent: 3.3 },
];


function makeDefaultProfile(account: string) {
  return {
    name: account,
    currentWeightKg: 65,
    currentHeightCm: 170,
    currentBodyFatPercent: 20,
    updatedAt: new Date().toISOString(),
  };
}

function ensureUserRecord(account: string, password: string) {
  const existing = db.prepare("SELECT * FROM users WHERE account = ?").get(account) as any;
  const now = new Date().toISOString();

  if (existing) {
    db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, existing.id);
    return existing;
  }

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

  const sampleFoods = SAMPLE_FOODS.map((food) => ({
    ...food,
    id: createId("food"),
    createdAt: now,
    updatedAt: now,
  }));
  for (const food of sampleFoods) {
    db.prepare("INSERT INTO food_items (id, user_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(food.id, user.id, JSON.stringify(food), now, now);
  }

  db.prepare("INSERT INTO portfolio_holdings (user_id, payload, updated_at) VALUES (?, ?, ?)").run(user.id, JSON.stringify(SAMPLE_PORTFOLIO), now);
  return user;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, message: "Macro Keep Track API is running" });
});

app.post("/api/telegram/webhook", async (req, res) => {
  try {
    await handleTelegramUpdate(req.body);
    res.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook failed", error);
    res.status(500).json({ ok: false, message: "Telegram webhook failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { account, password } = req.body as { account?: string; password?: string };
    if (!account?.trim() || !password) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const normalizedAccount = account.trim();
    const existing = db.prepare("SELECT * FROM users WHERE account = ?").get(normalizedAccount) as any;

    if (!existing) {
      const user = ensureUserRecord(normalizedAccount, password);
      return res.json({ ok: true, user: { id: user.id, account: user.account }, isFirstLogin: true });
    }

    if (existing.password !== password) {
      return res.status(401).json({ message: "Sai mật khẩu" });
    }

    db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(new Date().toISOString(), existing.id);
    return res.json({ ok: true, user: { id: existing.id, account: existing.account }, isFirstLogin: false });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Unable to login" });
  }
});

app.get("/api/users/:userId/profile", async (req, res) => {
  try {
    const row = db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(req.params.userId) as any;
    res.json(row ? {
      name: row.name,
      currentWeightKg: row.current_weight_kg,
      currentHeightCm: row.current_height_cm,
      currentBodyFatPercent: row.current_body_fat_percent,
      updatedAt: row.updated_at,
    } : makeDefaultProfile(req.params.userId));
  } catch (error) {
    res.status(500).json({ message: "Unable to load profile" });
  }
});

app.put("/api/users/:userId/profile", async (req, res) => {
  try {
    db.prepare("INSERT INTO user_profiles (user_id, name, current_weight_kg, current_height_cm, current_body_fat_percent, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name, current_weight_kg=excluded.current_weight_kg, current_height_cm=excluded.current_height_cm, current_body_fat_percent=excluded.current_body_fat_percent, updated_at=excluded.updated_at").run(
      req.params.userId,
      req.body.name,
      req.body.currentWeightKg,
      req.body.currentHeightCm,
      req.body.currentBodyFatPercent,
      new Date().toISOString(),
    );
    res.json(req.body);
  } catch (error) {
    res.status(500).json({ message: "Unable to save profile" });
  }
});

app.get("/api/users/:userId/foods", async (req, res) => {
  try {
    const rows = db.prepare("SELECT * FROM food_items WHERE user_id = ? ORDER BY created_at DESC").all(req.params.userId) as any[];
    res.json(rows.map((row) => JSON.parse(row.payload)));
  } catch (error) {
    res.status(500).json({ message: "Unable to load foods" });
  }
});

app.post("/api/users/:userId/foods", async (req, res) => {
  try {
    const nextFood = { ...req.body, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    db.prepare("INSERT INTO food_items (id, user_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(nextFood.id, req.params.userId, JSON.stringify(nextFood), nextFood.createdAt, nextFood.updatedAt);
    res.status(201).json(nextFood);
  } catch (error) {
    res.status(500).json({ message: "Unable to create food" });
  }
});

app.put("/api/users/:userId/foods/:foodId", async (req, res) => {
  try {
    const updated = { ...req.body, updatedAt: new Date().toISOString() };
    db.prepare("UPDATE food_items SET payload = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(JSON.stringify(updated), updated.updatedAt, req.params.foodId, req.params.userId);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Unable to update food" });
  }
});

app.delete("/api/users/:userId/foods/:foodId", async (req, res) => {
  try {
    db.prepare("DELETE FROM food_items WHERE id = ? AND user_id = ?").run(req.params.foodId, req.params.userId);
    res.status(204).end();
  } catch (error) {
    res.status(500).json({ message: "Unable to delete food" });
  }
});

app.get("/api/users/:userId/food-logs", async (req, res) => {
  try {
    const date = req.query.date as string | undefined;
    const rows = db.prepare("SELECT * FROM food_logs WHERE user_id = ? ORDER BY created_at DESC").all(req.params.userId) as any[];
    const logs = rows
      .map((row) => normalizeFoodLogEntry(JSON.parse(row.payload)))
      .filter((entry) => !date || entry.date === date);
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: "Unable to load food logs" });
  }
});

app.post("/api/users/:userId/food-logs", async (req, res) => {
  try {
    const entry = normalizeFoodLogEntry({
      ...req.body,
      id: req.body.id || createId("log"),
      userId: req.params.userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source: req.body.source === "telegram" ? "telegram" : "web",
    });
    db.prepare("INSERT INTO food_logs (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)").run(entry.id, req.params.userId, JSON.stringify(entry), entry.createdAt);
    res.status(201).json(entry);
  } catch (error) {
    res.status(500).json({ message: "Unable to create food log" });
  }
});

app.delete("/api/users/:userId/food-logs/:logId", async (req, res) => {
  try {
    db.prepare("DELETE FROM food_logs WHERE id = ? AND user_id = ?").run(req.params.logId, req.params.userId);
    res.status(204).end();
  } catch (error) {
    res.status(500).json({ message: "Unable to delete food log" });
  }
});

app.get("/api/users/:userId/fitness-goal", async (req, res) => {
  try {
    const row = db.prepare("SELECT * FROM fitness_goals WHERE user_id = ?").get(req.params.userId) as any;
    res.json(row ? JSON.parse(row.payload) : null);
  } catch (error) {
    res.status(500).json({ message: "Unable to load fitness goal" });
  }
});

app.put("/api/users/:userId/fitness-goal", async (req, res) => {
  try {
    db.prepare("INSERT INTO fitness_goals (user_id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at").run(req.params.userId, JSON.stringify(req.body), new Date().toISOString());
    res.json(req.body);
  } catch (error) {
    res.status(500).json({ message: "Unable to save fitness goal" });
  }
});

app.get("/api/users/:userId/portfolio", async (req, res) => {
  try {
    const row = db.prepare("SELECT * FROM portfolio_holdings WHERE user_id = ?").get(req.params.userId) as any;
    res.json(row ? JSON.parse(row.payload) : SAMPLE_PORTFOLIO);
  } catch (error) {
    res.status(500).json({ message: "Unable to load portfolio" });
  }
});

app.put("/api/users/:userId/portfolio", async (req, res) => {
  try {
    db.prepare("INSERT INTO portfolio_holdings (user_id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at").run(req.params.userId, JSON.stringify(req.body), new Date().toISOString());
    res.json(req.body);
  } catch (error) {
    res.status(500).json({ message: "Unable to save portfolio" });
  }
});

app.listen(PORT, () => {
  console.log(`Macro Keep Track API listening on http://localhost:${PORT}`);
  void startTelegramPolling();
});
