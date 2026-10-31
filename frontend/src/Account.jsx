import React, { useEffect, useState } from "react";
import {
  UserRound,
  Mail,
  LockKeyhole,
  LogOut,
  Save,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
} from "lucide-react";

/** Call a same-origin account API and surface its error detail. */
export async function api(path, method = "GET", body) {
  const options = { method, credentials: "same-origin" };
  if (method !== "GET") {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body || {});
  }
  const response = await fetch("/api/auth" + path, options);
  if (!response.ok) {
    let error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string" ? error.detail : "Invalid input",
    );
  }
  return response.status === 204 ? null : response.json();
}

/** Render sign-in, registration, profile settings, and logout controls. */
export function Account({ user, onUser, onTheme, initialTab = "login" }) {
  const [tab, setTab] = useState(initialTab),
    [name, setName] = useState(user?.name || ""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [theme, setTheme] = useState(user?.theme || "light"),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false);
  // Synchronize the editable fields when the authenticated account changes.
  useEffect(() => {
    setName(user?.name || "");
    setTheme(user?.theme || "light");
    setError("");
  }, [user]);
  /** Submit either credentials or account settings and update the parent state. */
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      let next;
      if (user) {
        next = await api("/settings", "PATCH", { name, theme });
        setSuccess("تنظیمات شما ذخیره شد.");
        onTheme(next.theme);
      } else {
        next = await api(
          tab === "signup" ? "/signup" : "/login",
          "POST",
          tab === "signup" ? { name, email, password } : { email, password },
        );
        onTheme(next.theme);
        setPassword("");
      }
      onUser(next);
    } catch (e) {
      let messages = {
        "Email is already registered": "این ایمیل قبلاً ثبت شده است.",
        "Invalid email or password": "ایمیل یا رمز عبور درست نیست.",
        "Invalid input": "اطلاعات واردشده معتبر نیست.",
        "Not signed in": "لطفاً دوباره وارد شوید.",
      };
      setError(
        messages[e.message] || "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.",
      );
    } finally {
      setBusy(false);
    }
  }
  /** Revoke the active session and reset the local account and theme state. */
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("/logout", "POST");
      onUser(null);
      setSuccess("با موفقیت خارج شدید.");
    } catch {
      setError("خروج انجام نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="account-page">
      <div className="account-intro">
        <div className="account-icon">
          <ShieldCheck size={22} />
        </div>
        <div>
          <h2>{user ? "تنظیمات حساب" : "حساب کاربری تریپلند"}</h2>
          <p>
            {user
              ? "اطلاعات و ظاهر حساب خود را مدیریت کنید."
              : "برای دسترسی به حساب خود وارد شوید یا ثبت‌نام کنید."}
          </p>
        </div>
      </div>
      <div className="account-card">
        {!user && (
          <div className="auth-tabs">
            <button
              className={tab === "login" ? "active" : ""}
              onClick={() => {
                setTab("login");
                setError("");
              }}
            >
              ورود
            </button>
            <button
              className={tab === "signup" ? "active" : ""}
              onClick={() => {
                setTab("signup");
                setError("");
              }}
            >
              ثبت‌نام
            </button>
          </div>
        )}
        <form onSubmit={submit} className="account-form">
          {(user || tab === "signup") && (
            <label>
              <span>
                <UserRound size={16} /> نام شما
              </span>
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="نام خود را وارد کنید"
                autoComplete="name"
              />
            </label>
          )}
          <label>
            <span>
              <Mail size={16} /> ایمیل
            </span>
            <input
              required
              type="email"
              maxLength={254}
              value={user ? user.email : email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              dir="ltr"
              disabled={!!user}
              autoComplete="email"
            />
          </label>
          {!user && (
            <label>
              <span>
                <LockKeyhole size={16} /> رمز عبور
              </span>
              <input
                required
                minLength={8}
                maxLength={128}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="حداقل ۸ کاراکتر"
                dir="ltr"
                autoComplete={
                  tab === "signup" ? "new-password" : "current-password"
                }
              />
            </label>
          )}
          {user && (
            <fieldset className="theme-options">
              <legend>ظاهر برنامه</legend>
              {[
                ["light", "روشن", Sun],
                ["dark", "تیره", Moon],
                ["system", "سیستم", Monitor],
              ].map(([value, label, Icon]) => (
                <label key={value} className={theme === value ? "chosen" : ""}>
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => setTheme(value)}
                  />
                  <Icon size={19} />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="account-success" role="status">
              {success}
            </p>
          )}
          <button
            type="submit"
            className="primary account-submit"
            disabled={busy}
          >
            {user ? (
              <>
                <Save size={16} /> ذخیره تنظیمات
              </>
            ) : tab === "signup" ? (
              "ساخت حساب"
            ) : (
              "ورود به حساب"
            )}
          </button>
        </form>
        {user && (
          <button className="logout" onClick={logout} disabled={busy}>
            <LogOut size={16} /> خروج از حساب
          </button>
        )}
        {!user && (
          <p className="account-note">
            حساب در این سرور ذخیره می‌شود. سفرهای ذخیره‌شده هنوز فقط روی همین
            مرورگر هستند.
          </p>
        )}
      </div>
    </section>
  );
}
