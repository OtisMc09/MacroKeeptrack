import { useEffect, useRef, useState } from "react";
import CheckCircle2 from "lucide-react/dist/esm/icons/check-circle-2.js";
import Layout from "./components/Layout";
import DashboardPage from "./pages/DashboardPage";
import FitnessGoalPage from "./pages/FitnessGoalPage";
import FoodManagerPage from "./pages/FoodManagerPage";
import LoginPage from "./pages/LoginPage";
import MacroTrackerPage from "./pages/MacroTrackerPage";
import type {
  AuthUser,
  FitnessGoalInput,
  FitnessGoalResult,
  FoodItem,
  FoodLogEntry,
  PageId,
  UserProfile,
} from "./types";
import { syncPortfolioPrices } from "./utils/calculations";
import {
  createFood,
  createFoodLog,
  deleteFood,
  deleteFoodLog,
  getFitnessGoal,
  getFoods,
  getFoodLogs,
  getPortfolio,
  getProfile,
  login,
  saveFitnessGoal,
  savePortfolio,
  updateFood,
  updateProfile,
} from "./services/api";

function Toast({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }

  return (
    <div className="fixed right-4 top-4 z-[70] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-soft">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      <span>{message}</span>
    </div>
  );
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [profile, setProfile] = useState<UserProfile>({
    name: "Người dùng",
    currentWeightKg: 65,
    currentHeightCm: 170,
    currentBodyFatPercent: 20,
    updatedAt: new Date().toISOString(),
  });
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [portfolioHoldings, setPortfolioHoldings] = useState([] as any[]);
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const userId = authUser?.id;
    if (!userId) {
      return;
    }

    const refreshData = async () => {
      try {
        const [nextProfile, nextFoods, nextLogs, nextGoal, nextPortfolio] = await Promise.all([
          getProfile(userId),
          getFoods(userId),
          getFoodLogs(userId),
          getFitnessGoal(userId),
          getPortfolio(userId),
        ]);

        setProfile(nextProfile);
        setFoodItems(nextFoods);
        setFoodLogs(nextLogs);
        setFitnessGoal(nextGoal);
        setPortfolioHoldings(nextPortfolio);
      } catch (error) {
        console.error("Unable to refresh app data", error);
      }
    };

    void refreshData();
    const intervalId = window.setInterval(() => {
      void refreshData();
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [authUser]);

  function showToast(message: string) {
    setToast(message);

    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }

  async function handleLogin(
    account: string,
    password: string,
    remember: boolean,
  ): Promise<{ ok: true; user: { id: string; account: string }; isFirstLogin: boolean } | { ok: false; error: string }> {
    try {
      const result = await login(account, password);
      if (!result.ok) {
        return result;
      }

      const currentUser = {
        id: result.user.id,
        account: result.user.account,
        password: "",
        remember,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      } as AuthUser;
      setAuthUser(currentUser);
      const nextProfile = await getProfile(result.user.id);
      const nextFoods = await getFoods(result.user.id);
      const nextLogs = await getFoodLogs(result.user.id);
      const nextGoal = await getFitnessGoal(result.user.id);
      const nextPortfolio = await getPortfolio(result.user.id);

      setProfile(nextProfile);
      setFoodItems(nextFoods);
      setFoodLogs(nextLogs);
      setFitnessGoal(nextGoal);
      setPortfolioHoldings(nextPortfolio);
      setActivePage("dashboard");
      showToast(result.isFirstLogin ? "Đã tạo tài khoản" : "Đăng nhập thành công");
      return result;
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Không thể đăng nhập" };
    }
  }

  function handleLogout() {
    setAuthUser(null);
    setActivePage("dashboard");
    showToast("Đã đăng xuất");
  }

  async function handleSaveProfile(nextProfile: UserProfile) {
    if (!authUser?.id) return;
    setProfile(nextProfile);
    await updateProfile(authUser.id, nextProfile);
  }

  async function handleAddFood(food: FoodItem) {
    if (!authUser?.id) return;
    const created = await createFood(authUser.id, food);
    setFoodItems([created, ...foodItems]);
  }

  async function handleUpdateFood(food: FoodItem) {
    if (!authUser?.id) return;
    const updated = await updateFood(authUser.id, food.id, food);
    setFoodItems(foodItems.map((item) => (item.id === updated.id ? updated : item)));
  }

  async function handleDeleteFood(foodId: string) {
    if (!authUser?.id) return;
    await deleteFood(authUser.id, foodId);
    setFoodItems(foodItems.filter((item) => item.id !== foodId));
  }

  async function handleAddLog(entry: FoodLogEntry) {
    if (!authUser?.id) return;
    const created = await createFoodLog(authUser.id, { ...entry, source: "web" });
    setFoodLogs([created, ...foodLogs]);
  }

  async function handleDeleteLog(entryId: string) {
    if (!authUser?.id) return;
    await deleteFoodLog(authUser.id, entryId);
    setFoodLogs(foodLogs.filter((entry) => entry.id !== entryId));
  }

  async function handleSyncProfileFromGoal(input: FitnessGoalInput) {
    setProfile((currentProfile) => {
      const nextProfile: UserProfile = {
        ...currentProfile,
        currentWeightKg: input.currentWeightKg,
        currentHeightCm: input.currentHeightCm,
        currentBodyFatPercent: input.currentBodyFatPercent,
        updatedAt: new Date().toISOString(),
      };

      if (authUser?.id) {
        void updateProfile(authUser.id, nextProfile);
      }
      return nextProfile;
    });
  }

  async function handleSaveGoal(goal: FitnessGoalResult) {
    if (!authUser?.id) return;
    setFitnessGoal(goal);
    await saveFitnessGoal(authUser.id, goal);
    handleSyncProfileFromGoal(goal.input);
  }

  async function handleSyncPortfolio() {
    if (!authUser?.id) return;
    const nextHoldings = syncPortfolioPrices(portfolioHoldings);
    setPortfolioHoldings(nextHoldings);
    await savePortfolio(authUser.id, nextHoldings);
    showToast("Đã đồng bộ danh mục đầu tư");
  }

  function renderPage() {
    switch (activePage) {
      case "goals":
        return (
          <FitnessGoalPage
            profile={profile}
            savedGoal={fitnessGoal}
            onSaveGoal={handleSaveGoal}
            onSyncProfile={handleSyncProfileFromGoal}
            onToast={showToast}
          />
        );
      case "tracker":
        return (
          <MacroTrackerPage
            foodItems={foodItems}
            logs={foodLogs}
            fitnessGoal={fitnessGoal}
            onAddLog={handleAddLog}
            onDeleteLog={handleDeleteLog}
            onToast={showToast}
          />
        );
      case "foods":
        return (
          <FoodManagerPage
            foodItems={foodItems}
            onAddFood={handleAddFood}
            onUpdateFood={handleUpdateFood}
            onDeleteFood={handleDeleteFood}
            onToast={showToast}
          />
        );
      case "dashboard":
      default:
        return (
          <DashboardPage
            profile={profile}
            logs={foodLogs}
            portfolioHoldings={portfolioHoldings}
            onSaveProfile={handleSaveProfile}
            onSyncPortfolio={handleSyncPortfolio}
            onToast={showToast}
          />
        );
    }
  }

  return (
    <>
      {authUser ? (
        <Layout
          activePage={activePage}
          user={authUser}
          onNavigate={setActivePage}
          onLogout={handleLogout}
        >
          {renderPage()}
        </Layout>
      ) : (
        <LoginPage onLogin={handleLogin} />
      )}
      <Toast message={toast} />
    </>
  );
}
