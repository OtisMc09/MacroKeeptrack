import { FormEvent, useState } from "react";
import KeyRound from "lucide-react/dist/esm/icons/key-round.js";
import LogIn from "lucide-react/dist/esm/icons/log-in.js";
import UserRound from "lucide-react/dist/esm/icons/user-round.js";

interface LoginPageProps {
  onLogin: (
    account: string,
    password: string,
    remember: boolean,
  ) => Promise<{ ok: true; user: { id: string; account: string }; isFirstLogin: boolean } | { ok: false; error: string }>;
}

interface LoginErrors {
  account?: string;
  password?: string;
  general?: string;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<LoginErrors>({});

  function validate(): boolean {
    const nextErrors: LoginErrors = {};

    if (!account.trim()) {
      nextErrors.account = "Tài khoản bắt buộc nhập";
    }

    if (!password) {
      nextErrors.password = "Mật khẩu bắt buộc nhập";
    } else if (!/^\d{6}$/.test(password)) {
      nextErrors.password = "Mật khẩu phải là 6 chữ số";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    const result = await onLogin(account, password, remember);

    if (!result.ok) {
      setErrors((current) => ({
        ...current,
        general: result.error,
        password: result.error === "Sai mật khẩu" ? result.error : current.password,
        account:
          result.error === "Tài khoản không đúng" ? result.error : current.account,
      }));
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <section className="grid w-full max-w-5xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-soft lg:grid-cols-[1fr_0.9fr]">
        <div className="px-6 py-8 sm:px-10">
          <div className="mb-8">
            <p className="text-sm font-bold uppercase text-teal-700">
              Macro Keep Track
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-950">
              Đăng nhập
            </h1>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            <label className="block">
              <span className="field-label">Tài khoản</span>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  className="field-input pl-9"
                  value={account}
                  onChange={(event) => setAccount(event.target.value)}
                  placeholder="Email hoặc tên tài khoản"
                  autoComplete="username"
                />
              </div>
              {errors.account && (
                <p className="field-error">{errors.account}</p>
              )}
            </label>

            <label className="block">
              <span className="field-label">Mật khẩu</span>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  className="field-input pl-9"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="6 chữ số"
                  autoComplete="current-password"
                  inputMode="numeric"
                  maxLength={6}
                  type="password"
                />
              </div>
              {errors.password && (
                <p className="field-error">{errors.password}</p>
              )}
            </label>

            <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-medium text-slate-700">
              <input
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <span>Ghi nhớ đăng nhập</span>
            </label>

            {errors.general && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
                {errors.general}
              </div>
            )}

            <button type="submit" className="primary-button w-full">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng nhập
            </button>
          </form>
        </div>

        <div className="hidden bg-teal-800 px-10 py-8 text-white lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-teal-100">
              Calories, macro và nhật ký ăn uống
            </p>
            <p className="mt-4 text-4xl font-bold leading-tight">
              Theo dõi mỗi ngày bằng dữ liệu rõ ràng.
            </p>
          </div>
          <div className="grid gap-3">
            <div className="rounded-lg bg-white/12 p-4">
              <p className="text-sm text-teal-100">Mục tiêu</p>
              <p className="mt-1 text-2xl font-bold">BMR + TDEE</p>
            </div>
            <div className="rounded-lg bg-amber-300 p-4 text-slate-950">
              <p className="text-sm font-semibold">Tracking</p>
              <p className="mt-1 text-2xl font-bold">Calories + macros</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
