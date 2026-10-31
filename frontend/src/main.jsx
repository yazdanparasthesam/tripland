import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { NeshanMap } from "./NeshanMap";
import { PlaceCommunity } from "./PlaceCommunity";
import { provinces } from "./provinces";
import { destinations } from "./destinations";
import { Account, api } from "./Account";
import DatePickerModule from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import { toISODate, fromISODate, tripDays, formatTripDate } from "./dates";
import { travelStyles, buildTripDays } from "./tripPlan";
import { routePoints, routeSamples, rankRestaurants } from "./routeRestaurants";
import {
  Compass,
  Map as MapIcon,
  MessageCircle,
  Bookmark,
  Settings,
  Search,
  Bell,
  ChevronDown,
  ArrowLeft,
  ArrowUpLeft,
  MapPin,
  CalendarDays,
  Wallet,
  SlidersHorizontal,
  Sparkles,
  Navigation,
  Plus,
  Send,
  X,
  Utensils,
  Camera,
  Mountain,
  Menu,
  Share2,
  Check,
  ExternalLink,
} from "lucide-react";
import "./style.css";

const places = {
  اصفهان: {
    center: [32.6546, 51.668],
    subtitle: "نصف جهان، تمام تجربه",
    image:
      "https://images.unsplash.com/photo-1570554886111-e80fcca6a029?auto=format&fit=crop&w=800&q=80",
    spots: [
      ["میدان نقش جهان", "تاریخ و فرهنگ", 32.6572, 51.6776, "۹:۰۰"],
      ["کاخ چهلستون", "هنر و معماری", 32.6578, 51.6692, "۱۱:۳۰"],
      ["رستوران شهرزاد", "غذاهای ایرانی", 32.6411, 51.6681, "۱۳:۳۰"],
      ["سی‌وسه پل", "قدم‌زدن و عکاسی", 32.6447, 51.6675, "۱۷:۰۰"],
    ],
  },
  شیراز: {
    center: [29.5918, 52.5837],
    subtitle: "شهر شعر، عطر و بهارنارنج",
    image:
      "https://images.unsplash.com/photo-1564769625392-651b5c141e19?auto=format&fit=crop&w=800&q=80",
    spots: [
      ["حافظیه", "تاریخ و فرهنگ", 29.6225, 52.5574, "۹:۰۰"],
      ["باغ ارم", "طبیعت و معماری", 29.6367, 52.5415, "۱۱:۳۰"],
      ["بازار وکیل", "خرید و غذا", 29.6158, 52.5577, "۱۳:۳۰"],
      ["مسجد نصیرالملک", "هنر و معماری", 29.6105, 52.5582, "۱۷:۰۰"],
    ],
  },
  تهران: {
    center: [35.6892, 51.389],
    subtitle: "شهری پر از کشف و تجربه",
    image:
      "https://images.unsplash.com/photo-1588880331179-bc9b93a8cb5e?auto=format&fit=crop&w=800&q=80",
    spots: [
      ["کاخ گلستان", "تاریخ و فرهنگ", 35.6792, 51.4206, "۹:۰۰"],
      ["بازار بزرگ تهران", "خرید و غذا", 35.6739, 51.4215, "۱۱:۳۰"],
      ["پل طبیعت", "قدم‌زدن و عکاسی", 35.7578, 51.4206, "۱۳:۳۰"],
      ["برج میلاد", "چشم‌انداز شهر", 35.7448, 51.3753, "۱۷:۰۰"],
    ],
  },
};
for (const [province, city, lat, lng] of provinces) {
  if (!places[city])
    places[city] = {
      center: [lat, lng],
      subtitle: `مرکز استان ${province}`,
      image: "/hero.png",
      spots: [],
    };
}
// Use the same province-specific photo in saved trips as in the destination list.
for (const item of destinations) {
  if (places[item.city]) places[item.city].image = item.image;
}
/** Normalize the CommonJS date-picker export for both Vite dev and production builds. */
const DatePicker = DatePickerModule.default || DatePickerModule;
/** Convert ASCII digits in a value to Persian digits for display. */
const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
/** Render the trip planner and coordinate map, chat, saved trips, and account views. */
function App() {
  const [destination, setDestination] = useState("اصفهان"),
    [startDate, setStartDate] = useState(""),
    [endDate, setEndDate] = useState(""),
    [budget, setBudget] = useState(""),
    [origin, setOrigin] = useState("تهران"),
    [currentLocation, setCurrentLocation] = useState(null),
    [locationStatus, setLocationStatus] = useState(""),
    [locationLoading, setLocationLoading] = useState(false),
    [route, setRoute] = useState(null),
    [routeStatus, setRouteStatus] = useState(""),
    [selectedPoint, setSelectedPoint] = useState(null),
    [interest, setInterest] = useState("تاریخی"),
    [planned, setPlanned] = useState(false),
    [planPlaces, setPlanPlaces] = useState([]),
    [planStatus, setPlanStatus] = useState(""),
    [restaurants, setRestaurants] = useState(null),
    [restaurantStatus, setRestaurantStatus] = useState(""),
    [showAllDestinations, setShowAllDestinations] = useState(false),
    [saved, setSaved] = useState(() =>
      JSON.parse(localStorage.getItem("tripland-saved") || "[]"),
    ),
    [view, setView] = useState("explore"),
    [chatOpen, setChatOpen] = useState(false),
    [chat, setChat] = useState([]),
    [message, setMessage] = useState(""),
    [chatLoading, setChatLoading] = useState(false),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [user, setUser] = useState(null),
    [theme, setTheme] = useState(() => {
      const stored = localStorage.getItem("tripland-theme");
      return ["light", "dark", "system"].includes(stored) ? stored : "light";
    }),
    [themeBusy, setThemeBusy] = useState(false);
  const routeRequest = useRef(0);
  const planRequest = useRef(0);
  const locationRequest = useRef(0);
  const place = places[destination];
  const originPoint = currentLocation || places[origin].center;
  const originLabel = currentLocation ? "موقعیت فعلی شما" : origin;
  const duration = tripDays(startDate, endDate);
  const itineraryDays = planned ? buildTripDays(startDate, duration, planPlaces) : [];
  const days = duration ? `${fa(duration)} روز` : "تاریخ انتخاب نشده";
  // Persist sample trips on this device whenever the saved list changes.
  useEffect(() => {
    localStorage.setItem("tripland-saved", JSON.stringify(saved));
  }, [saved]);
  // Restore the signed-in user and their theme if the session is still valid.
  useEffect(() => {
    api("/me")
      .then((u) => {
        setUser(u);
        setTheme(u.theme);
      })
      .catch(() => {});
  }, []);
  // Remember the last chosen theme on this device, including for guests.
  useEffect(() => { localStorage.setItem("tripland-theme", theme); }, [theme]);
  // Apply the chosen theme and follow OS changes when system mode is selected.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    // Resolve system mode into the actual CSS theme.
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  // Discard a previous route and stale responses after either endpoint changes.
  useEffect(() => {
    routeRequest.current++;
    setRoute(null);
    setRouteStatus("");
  }, [origin, destination, currentLocation]);
  // Invalidate unfinished or displayed plans whenever planning inputs change.
  useEffect(() => {
    planRequest.current++;
    setPlanned(false);
    setPlanPlaces([]);
    setPlanStatus("");
    setRestaurants(null);
    setRestaurantStatus("");
  }, [destination, origin, currentLocation, interest, startDate, endDate]);

  /** Build a date-based suggestion list from Neshan and request the driving route. */
  async function createPlan() {
    if (!duration) { notify("تاریخ رفت و بازگشت معتبر را انتخاب کنید."); return; }
    if (duration > 30) { notify("برای برنامه‌ریزی حداکثر ۳۰ روز انتخاب کنید."); return; }
    const requestId = ++planRequest.current;
    setPlanned(true);
    setPlanPlaces([]);
    setPlanStatus("در حال جستجوی مکان‌ها در نشان...");
    setRestaurants(null);
    setRestaurantStatus("");
    const routePromise = findRoute();
    if (interest === "شکم‌چرانی") {
      await loadRestaurants(requestId, routePromise);
      return;
    }
    try {
      const response = await fetch('/api/trip-places', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ center: { lat: place.center[0], lng: place.center[1] }, style: interest }),
      });
      if (!response.ok) throw new Error('search unavailable');
      const data = await response.json();
      if (!Array.isArray(data.places)) throw new Error('invalid search response');
      if (requestId !== planRequest.current) return;
      setPlanPlaces(data.places);
      setPlanStatus(data.places.length ? "پیشنهادها از جستجوی نشان در نزدیکی مرکز مقصد هستند؛ ترتیب و زمان بازدید را بررسی کنید." : "برای این سبک در نزدیکی مرکز مقصد نتیجه‌ای در نشان پیدا نشد؛ سبک دیگری را امتحان کنید.");
    } catch {
      if (requestId !== planRequest.current) return;
      // Existing examples are not live POI data; never claim they came from Neshan.
      const match = { 'تاریخی': /تاریخ|فرهنگ|معماری/, 'طبیعت‌گردی': /طبیعت|قدم/, 'غذا و کافه': /غذا/, 'خرید و بازار': /خرید/, 'فرهنگی و هنری': /هنر|فرهنگ/, 'خانوادگی': /طبیعت|قدم/ }[interest];
      const fallback = match ? place.spots.filter((spot) => match.test(spot[1])).map((spot) => ({ title: spot[0], address: spot[1], lat: spot[2], lng: spot[3] })) : [];
      setPlanPlaces(fallback);
      setPlanStatus(fallback.length ? "جستجوی نشان در دسترس نیست؛ فقط چند پیشنهاد نمونه آفلاین نمایش داده می‌شود، نه اطلاعات زنده." : "جستجوی مکان‌های نشان در دسترس نیست یا برای این سبک فعال نشده است؛ برای پیشنهاد مکان دوباره تلاش کنید.");
    }
  }

  /** Search destination and sampled Neshan route points; never substitute fake ratings. */
  async function loadRestaurants(requestId, routePromise) {
    setRestaurantStatus("در حال جستجوی رستوران‌ها در نشان...");
    async function search(center) {
      const response = await fetch('/api/trip-places', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ center: { lat: center[0], lng: center[1] }, style: 'شکم‌چرانی' }),
      });
      if (!response.ok) throw new Error('search unavailable');
      const data = await response.json();
      if (!Array.isArray(data.places)) throw new Error('invalid search response');
      return data.places;
    }
    const destinationPromise = search(place.center).then(value => ({value}), () => ({error: true}));
    const routeData = await routePromise;
    const points = routePoints(routeData);
    const samples = routeSamples(points);
    const routeResults = await Promise.allSettled(samples.map(search));
    const destinationResult = await destinationPromise;
    if (requestId !== planRequest.current) return;
    const grouped = rankRestaurants(destinationResult.value || [], routeResults.flatMap(result => result.status === 'fulfilled' ? result.value : []), points, place.center);
    setRestaurants({ ...grouped, destinationError: Boolean(destinationResult.error), routeUnavailable: !samples.length, routeSearchError: routeResults.length > 0 && routeResults.every(result => result.status === 'rejected') });
    setPlanPlaces(grouped.destination);
    setPlanStatus(destinationResult.error ? "جستجوی رستوران‌های مقصد در نشان در دسترس نیست." : grouped.destination.length ? "رستوران‌های مقصد برای برنامه روزانه پیشنهاد شده‌اند." : "رستورانی در جستجوی مقصد پیدا نشد.");
    const partial = routeResults.some(result => result.status === 'rejected');
    setRestaurantStatus(destinationResult.error && (partial || !samples.length) ? "جستجوی رستوران در نشان در دسترس نیست؛ اتصال یا فعال بودن Search API نشان را بررسی کنید." : !samples.length ? "مسیر نشان در دسترس نیست؛ رستوران‌های بین راه قابل جستجو نیستند." : partial ? "بخشی از جستجوی بین راه ناموفق بود؛ نتایج ممکن است ناقص باشند." : "");
  }

  /** Request location only on explicit user action; keep precise coordinates in memory. */
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("موقعیت‌یابی در این مرورگر در دسترس نیست. یک استان مبدأ انتخاب کنید.");
      return;
    }
    const requestId = ++locationRequest.current;
    setCurrentLocation(null);
    setLocationLoading(true);
    setLocationStatus("در حال دریافت موقعیت؛ در صورت درخواست، دسترسی را تأیید کنید.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequest.current) return;
        setLocationLoading(false);
        const { latitude, longitude } = coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
          setLocationStatus("مختصات دریافت‌شده معتبر نیست؛ دوباره تلاش کنید یا یک استان مبدأ انتخاب کنید.");
          return;
        }
        setCurrentLocation([latitude, longitude]);
        setLocationStatus("موقعیت فعلی مبدأ است؛ با درخواست مسیر، مختصات به سرویس مسیریابی ارسال می‌شود.");
      },
      (error) => {
        if (requestId !== locationRequest.current) return;
        setLocationLoading(false);
        setLocationStatus(error.code === 1 ? "دسترسی به موقعیت رد شد. در تنظیمات مرورگر اجازه دهید یا یک استان مبدأ انتخاب کنید." : "دریافت موقعیت ممکن نشد. دوباره تلاش کنید یا یک استان مبدأ انتخاب کنید.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  }
  /** Request a Neshan route from the selected province or current location. */
  async function findRoute() {
    if (currentLocation && (currentLocation[0] < 24 || currentLocation[0] > 41 || currentLocation[1] < 44 || currentLocation[1] > 64)) {
      setRouteStatus("موقعیت فعلی خارج از محدوده مسیریابی پشتیبانی‌شده ایران است؛ یک استان مبدأ انتخاب کنید.");
      return;
    }
    if (!currentLocation && origin === destination) {
      setRouteStatus("مبدأ و مقصد باید متفاوت باشند.");
      return;
    }
    const requestId = ++routeRequest.current;
    setRoute(null);
    setRouteStatus("در حال دریافت مسیر از نشان...");
    try {
      let a = originPoint,
        b = place.center;
      let res = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: { lat: a[0], lng: a[1] },
          destination: { lat: b[0], lng: b[1] },
        }),
      });
      if (!res.ok)
        throw new Error(
          res.status === 503
            ? "برای مسیریابی کلید سرویس نشان باید در سرور تنظیم شود."
            : "دریافت مسیر نشان ممکن نشد. لطفاً دوباره تلاش کنید.",
        );
      let data = await res.json();
      if (requestId !== routeRequest.current) return;
      setRoute(data);
      setRouteStatus("");
      return data;
    } catch (error) {
      if (requestId === routeRequest.current) setRouteStatus(error.message);
    }
  }
  /** Apply the header theme and persist it to a signed-in user's account. */
  async function changeTheme(value) {
    const previous = theme;
    setTheme(value);
    if (!user) return;
    setThemeBusy(true);
    try {
      const updated = await api("/settings", "PATCH", { name: user.name, theme: value });
      setUser(updated);
    } catch {
      setTheme(previous);
      notify("ذخیره ظاهر حساب انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setThemeBusy(false);
    }
  }
  /** Navigate between app sections and close the mobile menu. */
  function changeView(v) {
    setView(v);
    setMenu(false);
  }
  /** Save the current sample trip locally, enforcing the device-only limit of three. */
  function save() {
    if (!duration) { notify("تاریخ رفت و بازگشت معتبر را انتخاب کنید."); return; }
    const item = {
      destination,
      origin,
      usedCurrentLocation: Boolean(currentLocation),
      days,
      startDate,
      endDate,
      budget,
      interest,
      date: new Date().toLocaleDateString("fa-IR"),
    };
    if (saved.length >= 3) {
      notify("در نسخه اولیه می‌توانید تا ۳ سفر ذخیره کنید.");
      return;
    }
    setSaved([item, ...saved]);
    notify("سفر شما ذخیره شد");
  }
  /** Display a temporary status message to the user. */
  function notify(t) {
    setToast(t);
    setTimeout(() => setToast(""), 3000);
  }
  /** Send a chat message through the backend and append a reply or error. */
  async function send() {
    if (!message.trim() || chatLoading) return;
    const m = message.trim();
    setMessage("");
    setChat((prev) => [...prev, { role: "user", text: m }]);
    setChatLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination, message: m }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || "ai_service_unavailable");
      }
      const data = await response.json();
      setChat((prev) => [...prev, { role: "assistant", text: data.reply, mode: data.mode }]);
    } catch (error) {
      const messages = {
        provider_unreachable: "سرور به Groq دسترسی ندارد. برای چت واقعی سرویس AI باید روی شبکه‌ای با دسترسی به api.groq.com اجرا شود.",
        provider_rejected: "Groq درخواست را رد کرد. کلید، دسترسی حساب و مدل انتخاب‌شده را در پنل Groq بررسی کنید.",
        provider_rate_limited: "محدودیت درخواست Groq فعال است. کمی بعد دوباره تلاش کنید یا سهمیه حساب را بررسی کنید.",
        provider_unavailable: "سرویس Groq پاسخ قابل استفاده نداد. کمی بعد دوباره تلاش کنید و تنظیمات مدل را بررسی کنید.",
      };
      setChat((prev) => [
        ...prev,
        { role: "assistant", text: messages[error.message] || "ارتباط با سرویس دستیار برقرار نشد؛ وضعیت سرویس AI را بررسی کنید." },
      ]);
    } finally {
      setChatLoading(false);
    }
  }
  /** Share the sample itinerary using the native share sheet or clipboard. */
  function share() {
    let text = `برنامه سفر ${days}${duration ? ` (${formatTripDate(startDate)} تا ${formatTripDate(endDate)})` : ""} به ${destination} در تریپلند: ${place.spots.map((s) => s[0]).join("، ")}`;
    if (navigator.share)
      navigator.share({ title: "سفر من در تریپلند", text }).catch(() => {});
    else
      navigator.clipboard
        ?.writeText(text)
        .then(() => notify("برنامه سفر کپی شد"))
        .catch(() => notify("امکان کپی در این مرورگر وجود ندارد"));
  }
  return (
    <div className="app" dir="rtl">
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <div className="brand">
          <img className="brand-logo" src="/logo.jpg" alt="لوگوی تریپلند" />
          <div>
            <strong>تریپلند</strong>
            <small>همسفر هوشمند تو</small>
          </div>
        </div>
        <div className="side-label">منوی اصلی</div>
        <nav>
          <button
            className={view === "explore" ? "active" : ""}
            onClick={() => changeView("explore")}
          >
            <Compass /> کشف سفر <span>⌁</span>
          </button>
          <button
            onClick={() => {
              changeView("explore");
              document
                .getElementById("map")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <MapIcon /> نقشه سفر
          </button>
          <button onClick={() => setChatOpen(true)}>
            <MessageCircle /> گفت‌وگو با دستیار <i>جدید</i>
          </button>
          <button
            className={view === "saved" ? "active" : ""}
            onClick={() => changeView("saved")}
          >
            <Bookmark /> سفرهای ذخیره‌شده
          </button>
        </nav>
        <div className="side-label other">سایر</div>
        <nav>
          <button
            className={view === "settings" ? "active" : ""}
            onClick={() => changeView("settings")}
          >
            <Settings /> تنظیمات و حساب کاربری
          </button>
        </nav>
        <div className="side-bottom">
          <div className="mini-art">
            ✳ <span>✦</span>
          </div>
          <strong>هر سفر، یک داستان تازه</strong>
          <p>با تریپلند سفر بعدی‌ات رو هوشمندانه برنامه‌ریزی کن.</p>
          <button
            onClick={() => {
              changeView("explore");
              document
                .getElementById("planner")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            شروع برنامه‌ریزی <ArrowLeft size={15} />
          </button>
        </div>
        <div
          className="profile"
          role="button"
          tabIndex={0}
          onClick={() => changeView("settings")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") changeView("settings");
          }}
        >
          <div className="avatar">{user?.name?.[0] || "م"}</div>
          <div>
            <strong>{user?.name || "مسافر تریپلند"}</strong>
            <small>{user ? "حساب کاربری" : "ورود / ثبت‌نام"}</small>
          </div>
          <ChevronDown size={16} />
        </div>
      </aside>
      <main>
        <header>
          <button className="mobile-menu" onClick={() => setMenu(!menu)}>
            <Menu />
          </button>
          <div>
            <h1>
              {view === "settings"
                ? "تنظیمات و حساب"
                : view === "saved"
                  ? "سفرهای ذخیره‌شده"
                  : "کشف سفر"}
            </h1>
            <p>
              {view === "settings"
                ? "حساب و ظاهر برنامه"
                : view === "saved"
                  ? "خاطره‌ها و برنامه‌های سفر شما"
                  : "دنیای بعدی‌ات رو کشف کن!"}
            </p>
          </div>
          <div className="header-actions">
            <button
              className="search-top"
              onClick={() =>
                document
                  .getElementById("planner")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Search size={18} /> <span>جستجوی مقصد، تجربه و ...</span>
              <kbd>⌘ K</kbd>
            </button>
            <label className="theme-switch"><span>ظاهر</span><select aria-label="تغییر ظاهر برنامه" value={theme} disabled={themeBusy} onChange={(event) => changeTheme(event.target.value)}><option value="light">☀ روشن</option><option value="dark">☾ تیره</option><option value="system">◐ سیستم</option></select></label>
            <button
              className="bell"
              onClick={() => notify("در حال حاضر اعلان جدیدی ندارید")}
            >
              <Bell size={19} />
              <b />
            </button>
            <div className="header-avatar">م</div>
          </div>
        </header>
        {view === "settings" ? (
          <Account user={user} onUser={setUser} onTheme={setTheme} />
        ) : view === "saved" ? (
          <section className="saved-page">
            <div className="section-head">
              <div>
                <h2>سفرهای من</h2>
                <p>برنامه‌های ذخیره‌شده روی همین دستگاه</p>
              </div>
              <button className="outline" onClick={() => changeView("explore")}>
                <Plus size={16} /> سفر جدید
              </button>
            </div>
            {saved.length === 0 ? (
              <div className="empty">
                <Bookmark size={35} />
                <h3>هنوز سفری ذخیره نکرده‌اید</h3>
                <p>اولین برنامه سفرتان را بسازید و اینجا نگه دارید.</p>
                <button
                  className="primary"
                  onClick={() => changeView("explore")}
                >
                  کشف مقصدها
                </button>
              </div>
            ) : (
              <div className="saved-grid">
                {saved.map((s, i) => (
                  <article className="saved-card" key={i}>
                    <img
                      src={(places[s.destination] || places["اصفهان"]).image}
                      alt=""
                    />
                    <div>
                      <h3>سفر به {s.destination}</h3>
                      <p>
                        {s.days || "تاریخ ثبت نشده"}{s.startDate && s.endDate ? ` · ${formatTripDate(s.startDate)} تا ${formatTripDate(s.endDate)}` : ""} · بودجه{" "}
                        {/^\d+$/.test(String(s.budget))
                          ? `${fa(Number(s.budget).toLocaleString("en-US"))} تومان`
                          : "ثبت نشده"}{" "}
                        · {s.date}
                      </p>
                      <button
                        onClick={() => {
                          setDestination(s.destination);
                          locationRequest.current++;
                          setLocationLoading(false);
                          setCurrentLocation(null);
                          setLocationStatus(s.usedCurrentLocation ? "برای استفاده از موقعیت فعلی، دوباره دسترسی موقعیت را انتخاب کنید." : "");
                          setOrigin(s.origin || "تهران");
                          setStartDate(s.startDate || "");
                          setEndDate(s.endDate || "");
                          setBudget(
                            /^\d+$/.test(String(s.budget))
                              ? String(s.budget)
                              : "",
                          );
                          setInterest(s.interest);
                          setPlanned(true);
                          changeView("explore");
                        }}
                      >
                        مشاهده برنامه ←
                      </button>
                      <button
                        className="delete"
                        onClick={() =>
                          setSaved(saved.filter((_, j) => j !== i))
                        }
                      >
                        حذف
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="content">
            <section className="hero">
              <div className="hero-content">
                <div className="hero-pill">
                  <Sparkles size={14} /> سفر هوشمند، خاطره ماندگار
                </div>
                <h2>
                  سفرت رو زندگی کن،
                  <br />
                  <em>برنامه‌ریزی‌ش با ما!</em>
                </h2>
                <p>
                  از رویا تا مقصد، کنارت هستیم تا سفر بعدی‌ات
                  <br /> همون چیزی بشه که همیشه می‌خواستی.
                </p>
                <button
                  onClick={() =>
                    document
                      .getElementById("planner")
                      .scrollIntoView({ behavior: "smooth" })
                  }
                >
                  شروع برنامه‌ریزی <ArrowLeft size={17} />
                </button>
              </div>
              <div className="hero-location">
                <MapPin size={15} /> میدان نقش جهان، اصفهان
              </div>
              <div className="hero-dots">
                <b />
                <i />
                <i />
              </div>
            </section>
            <section className="planner" id="planner">
              <div className="planner-heading">
                <div className="spark-icon">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h2>
                    سفر بعدی‌ات رو بساز <span>✦</span>
                  </h2>
                  <p>فقط چند تا انتخاب کوچیک، تا یک سفر بزرگ!</p>
                </div>
              </div>
              <div className="form-row">
                <label>
                  <span>
                    <MapPin size={15} /> استان مقصد (مرکز استان)
                  </span>
                  <select
                    value={destination}
                    onChange={(e) => {
                      setSelectedPoint(null);
                      setDestination(e.target.value);
                      setPlanned(false);
                    }}
                  >
                    {provinces.map(([province, city]) => (
                      <option key={province} value={city}>
                        {province} — {city}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>
                    <Navigation size={15} /> استان مبدأ (مرکز استان)
                  </span>
                  <select
                    value={origin}
                    onChange={(e) => { locationRequest.current++; setLocationLoading(false); setCurrentLocation(null); setLocationStatus(""); setOrigin(e.target.value); }}
                  >
                    {provinces.map(([province, city]) => (
                      <option key={province} value={city}>
                        {province} — {city}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="date-field">
                  <span><CalendarDays size={15} /> تاریخ رفت</span>
                  <DatePicker calendar={persian} locale={persianFa} value={fromISODate(startDate)} format="YYYY/MM/DD" editable={false} placeholder="انتخاب تاریخ رفت" onChange={(value) => { const next = value ? toISODate(value.toDate()) : ""; setStartDate(next); if (endDate && (!next || endDate < next)) setEndDate(""); setPlanned(false); }} />
                </label>
                <label className="date-field">
                  <span><CalendarDays size={15} /> تاریخ بازگشت</span>
                  <DatePicker calendar={persian} locale={persianFa} value={fromISODate(endDate)} minDate={fromISODate(startDate) || undefined} format="YYYY/MM/DD" editable={false} placeholder="انتخاب تاریخ بازگشت" onChange={(value) => { setEndDate(value ? toISODate(value.toDate()) : ""); setPlanned(false); }} />
                </label>
                <label>
                  <span>
                    <Wallet size={15} /> بودجه سفر (تومان)
                  </span>
                  <input
                    inputMode="numeric"
                    value={
                      budget ? fa(Number(budget).toLocaleString("en-US")) : ""
                    }
                    placeholder="مثلاً ۱۰,۰۰۰,۰۰۰"
                    onChange={(e) => {
                      const normalized = e.target.value
                        .replace(/[۰-۹]/g, (c) => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))
                        .replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c))
                        .replace(/[^0-9]/g, "")
                        .slice(0, 12);
                      setBudget(normalized);
                    }}
                  />
                </label>
                <label>
                  <span>
                    <SlidersHorizontal size={15} /> سبک سفر
                  </span>
                  <select
                    value={interest}
                    onChange={(e) => setInterest(e.target.value)}
                  >
                    {travelStyles.map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </label>
                <button
                  className="primary plan-btn"
                  onClick={createPlan}
                >
                  <Sparkles size={17} /> برنامه سفرم رو بساز
                </button>
              </div>
              <div className="food-shortcut-row">
                <button type="button" className="food-shortcut" aria-pressed={interest === "شکم‌چرانی"} onClick={() => setInterest("شکم‌چرانی")}><Utensils size={16} /> شکم‌چرانی</button>
                <span>برای دیدن رستوران‌های مسیر و مقصد، این گزینه را انتخاب و برنامه سفر را بسازید.</span>
              </div>
              <div className="date-summary" aria-live="polite">{duration ? `مدت سفر: ${days} (روز رفت و بازگشت محاسبه شده‌اند)` : "تاریخ رفت و بازگشت را در تقویم شمسی انتخاب کنید."}</div>
              <div className="planner-foot">
                <span>
                  <Check size={13} /> ساده و سریع
                </span>
                <span>
                  <Check size={13} /> متناسب با سلیقه شما
                </span>
                <span>
                  <Check size={13} /> رایگان برای ۳ سفر
                </span>
                <a onClick={() => setChatOpen(true)}>
                  نیاز به راهنمایی داری؟ <ArrowLeft size={13} />
                </a>
              </div>
            </section>
            <div className="section-head destinations-head">
              <div>
                <div className="eyebrow">
                  الهام برای سفر بعدی <span>✦</span>
                </div>
                <h2>
                  مقصدهای محبوب <span>♥</span>
                </h2>
                <p>جاهایی که نباید از دست بدی!</p>
              </div>
              <button
                className="text-button"
                aria-expanded={showAllDestinations}
                aria-controls="destination-list"
                onClick={() => setShowAllDestinations((value) => !value)}
              >
                {showAllDestinations ? "نمایش کمتر" : "مشاهده همه ۳۱ مقصد"} <ArrowLeft size={16} />
              </button>
            </div>
            <div className="destination-grid" id="destination-list">
              {(showAllDestinations
                ? destinations
                : ["اصفهان", "فارس", "تهران"].map((province) => destinations.find((item) => item.province === province))
              ).map(({ province, city, caption, image, source, author, authorUrl, license }) => (
                <article key={province} className="destination-item">
                  <button
                    className={"destination-card " + (destination === city ? "selected" : "")}
                    aria-pressed={destination === city}
                    aria-label={`انتخاب استان ${province}، مرکز ${city}`}
                    onClick={() => {
                      setDestination(city);
                      setPlanned(false);
                    }}
                    style={{ backgroundImage: `linear-gradient(0deg,rgba(15,25,25,.82),transparent 75%),url('${image}')` }}
                  >
                    <span className="card-bottom">
                      <span><strong>{province}</strong><small>{caption}</small></span>
                      <span className="round-arrow"><ArrowUpLeft size={17} /></span>
                    </span>
                  </button>
                  <div className="photo-credit">
                    {author && <><span dir="ltr">{author}</span> · {authorUrl && <><a href={authorUrl} target="_blank" rel="noreferrer">گالری عکاس</a> · </>}<a href={license} target="_blank" rel="noreferrer">مجوز</a> · </>}
                    <a href={source} target="_blank" rel="noreferrer">منبع عکس ↗</a>
                  </div>
                </article>
              ))}
            </div>
            <p className="destination-note">با انتخاب هر استان، مرکز آن برای برنامه‌ریزی و مسیریابی انتخاب می‌شود. تصاویر برای نمایش تغییر اندازه داده شده‌اند.</p>
            <div className="section-head trip-head">
              <div>
                <div className="eyebrow">
                  یک نگاه به سفر شما <span>✦</span>
                </div>
                <h2>
                  {planned ? "برنامه پیشنهادی سفر" : "سفرت رو روی نقشه ببین"}
                </h2>
                <p>دیدنی‌ها و تجربه‌های جذاب {destination}، یک‌جا روی نقشه</p>
              </div>
              <div className="trip-actions">
                <button className="outline" onClick={share}>
                  <Share2 size={16} /> اشتراک‌گذاری
                </button>
                <button className="outline" onClick={save}>
                  <Bookmark size={16} /> ذخیره سفر
                </button>
              </div>
            </div>
            <section className="trip-panel">
              <div className="itinerary">
                <div className="itinerary-title">
                  <div>
                    <span className="tiny-label">پیشنهاد سفر</span>
                    <h3>
                      گردش در {destination} <span>✦</span>
                    </h3>
                    <p>
                      <MapPin size={13} /> {place.subtitle}
                    </p>
                  </div>
                  <div className="days-badge">{days}</div>
                </div>
                <div className="route-controls">
                  <strong>
                    مسیر {originLabel} به {destination}
                  </strong>
                  <small>{currentLocation ? "مبدأ: موقعیت فعلی · مقصد: مرکز استان · خودرو" : "مبدأ و مقصد: مرکز استان‌ها · خودرو"}</small>
                  <button className="outline location-button" onClick={useCurrentLocation} disabled={locationLoading}><Navigation size={15}/> {locationLoading ? "در حال دریافت موقعیت..." : "استفاده از موقعیت فعلی من"}</button>
                  {currentLocation && <button className="location-reset" onClick={() => { locationRequest.current++; setCurrentLocation(null); setLocationStatus(""); }}>بازگشت به مبدأ انتخاب‌شده: {origin}</button>}
                  {locationStatus && <p role="status">{locationStatus}</p>}
                  <button className="outline" onClick={() => { if (interest === "شکم‌چرانی") { setRestaurants(null); setRestaurantStatus("برای جستجوی دوباره رستوران‌های این مسیر، برنامه سفر را دوباره بسازید."); planRequest.current++; } findRoute(); }}>
                    دریافت مسیر و زمان از نشان
                  </button>
                  <a className="neshan-link" href={`https://nshn.ir/?origin=${originPoint.join(",")}&destination=${place.center.join(",")}&vehicle=d`} target="_blank" rel="noreferrer">باز کردن مسیر در نشان <ExternalLink size={13}/></a>
                  {route && (
                    <p>
                      تخمین نشان با ترافیک هنگام درخواست (نه پیش‌بینی روز سفر): مسافت {fa((route.distance_m / 1000).toFixed(1))} کیلومتر
                      · زمان: {fa(Math.round(route.duration_s / 60))} دقیقه
                    </p>
                  )}
                  {route?.instructions?.length > 0 && (
                    <details>
                      <summary>راهنمای قدم‌به‌قدم مسیر</summary>
                      <ol>
                        {route.instructions.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </details>
                  )}
                  {routeStatus && <p role="status">{routeStatus}</p>}
                </div>
                {planned && interest === "شکم‌چرانی" && <section className="restaurants" aria-live="polite">
                  <h4>رستوران‌های مسیر و مقصد</h4>
                  <p className="notice">امتیاز و نظر رستوران در پاسخ جستجوی نشان موجود نیست؛ ترتیب بر اساس موقعیت است، نه کیفیت. فاصله‌ها خط مستقیم‌اند و زمان انحراف از مسیر نیستند.</p>
                  {restaurantStatus && <p role="status" className="notice">{restaurantStatus}</p>}
                  {restaurants && <>
                    <strong>در طول مسیر · به ترتیب حرکت</strong>
                    <p className="notice">جستجو فقط در چهار نقطه از مسیر انجام می‌شود؛ ممکن است بعضی رستوران‌ها پیدا نشوند.</p>
                    {restaurants.along.length ? restaurants.along.map((item, i) => <div className="restaurant-row" key={`${item.title}-${item.lat}-${item.lng}`}><button className="place-select" onClick={() => setSelectedPoint({lat:item.lat,lng:item.lng})}>{fa(i + 1)}. {item.title}</button><small>{item.address} · فاصله تقریبی از مسیر {fa(item.distance.toFixed(1))} کیلومتر</small></div>) : <p className="notice">{restaurants.routeUnavailable ? "به مسیر نشان نیاز است." : restaurants.routeSearchError ? "جستجوی مسیر ناموفق بود." : "رستورانی در نقاط جستجوشدهٔ مسیر یافت نشد."}</p>}
                    <strong>در مقصد · نزدیک‌تر به مرکز شهر</strong>
                    {restaurants.destination.length ? restaurants.destination.map((item, i) => <div className="restaurant-row" key={`${item.title}-${item.lat}-${item.lng}`}><button className="place-select" onClick={() => setSelectedPoint({lat:item.lat,lng:item.lng})}>{fa(i + 1)}. {item.title}</button><small>{item.address} · فاصله تقریبی از مرکز {fa(item.distance.toFixed(1))} کیلومتر</small></div>) : <p className="notice">{restaurants.destinationError ? "جستجوی مقصد ناموفق بود." : "رستورانی در محدوده مقصد یافت نشد."}</p>}
                  </>}
                </section>}
                {planned ? <div className="trip-days" aria-live="polite">
                  <p className="notice">{planStatus}</p>
                  {itineraryDays.map((day, index) => <section key={day.date} className="trip-day">
                    <div className="day-title"><strong>روز {fa(index + 1)}</strong><span>{formatTripDate(day.date)}</span></div>
                    {day.places.length ? <div className="timeline">{day.places.map((item, i) => <div className="stop" key={`${item.title}-${item.lat}-${item.lng}`}>
                      <div className="stop-number">{fa(i + 1)}</div>
                      <div><button className="place-select" onClick={() => setSelectedPoint({lat:item.lat,lng:item.lng})}>{item.title}</button><small>{item.address}</small></div>
                    </div>)}</div> : <p className="notice">پیشنهادی برای این روز در دسترس نیست.</p>}
                  </section>)}
                  <p className="notice">پیشنهادها به صورت ساده بین روزها تقسیم شده‌اند، نه براساس زمان بازدید یا بهینه‌سازی مسیر. ساعت کاری، فاصله، هزینه و شرایط ایمنی را بررسی کنید؛ بودجه در این نسخه محاسبه نمی‌شود.</p>
                </div> : <p className="notice">تاریخ و سبک سفر را انتخاب کنید و «برنامه سفرم رو بساز» را بزنید.</p>}
                <a
                  className="booking"
                  href={`https://www.google.com/search?q=${encodeURIComponent("رزرو هتل " + destination)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  جستجوی اقامت در {destination} <ExternalLink size={13} />
                </a>
              </div>
              <div className="map-wrap" id="map">
                <NeshanMap origin={originPoint} destination={place.center} originName={originLabel} destinationName={destination} route={route} restaurantMarkers={restaurants ? [...restaurants.along, ...restaurants.destination] : []} showOrigin={Boolean(currentLocation)} selectedPoint={selectedPoint} onSelectPoint={setSelectedPoint} />
              </div>
            </section>
            <PlaceCommunity key={selectedPoint ? `${selectedPoint.lat.toFixed(4)},${selectedPoint.lng.toFixed(4)}` : `${place.center[0].toFixed(4)},${place.center[1].toFixed(4)}`} point={selectedPoint || {lat:place.center[0],lng:place.center[1]}} destination={destination} selected={Boolean(selectedPoint)} author={user?.name} />
            <div className="bottom-note">
              <Sparkles size={16} /> هر سفر، شروع یک داستان جدیده. داستان بعدی
              تو کجاست؟
            </div>
          </div>
        )}
      </main>
      <button className="chat-fab" onClick={() => setChatOpen(!chatOpen)}>
        <MessageCircle size={22} />
        <span>از دستیار سفر بپرس</span>
      </button>
      {chatOpen && (
        <div className="chat-box">
          <div className="chat-header">
            <div>
              <strong>دستیار سفر تریپلند ✨</strong>
              <small>همراه تو در مسیر کشف</small>
            </div>
            <button onClick={() => setChatOpen(false)}>
              <X size={19} />
            </button>
          </div>
          <div className="chat-body">
            <div className="bot-msg">
              سلام! من دستیار سفر تریپلند هستم. دوست داری درباره سفر به{" "}
              {destination} چی بدونی؟
              <small>
                در صورت فعال بودن مدل، پیام و مقصد شما برای Groq ارسال می‌شود. پاسخ‌ها اطلاعات زنده نیستند؛ اطلاعات حساس نفرستید.
              </small>
            </div>
            {chat.map((c, i) => (
              <div
                key={i}
                className={c.role === "user" ? "user-msg" : "bot-msg"}
              >
                {c.text}
                {c.role === "assistant" && c.mode && <small>{c.mode === "llm" ? "پاسخ مدل؛ اطلاعات زنده نیست" : "پاسخ نمونه؛ مدل فعال نیست"}</small>}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="پیامت رو بنویس..."
            />
            <button aria-label="ارسال" disabled={chatLoading}>
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
