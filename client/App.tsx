import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useJournal, changeJournal } from "./state/journal";
import { asDate, dayKey } from "./state/model";
import { Icon, type IconName } from "./ui/Icon";
import { Card, Heading, prettyDay, type ModalName } from "./ui/common";
import { Affirmation, Calendar, Habits, Rituals } from "./features/Day";
import { News, Interests, Adaptation } from "./features/News";
import { Dialogs } from "./features/Dialogs";
const routes = {
  day: "Мой день",
  news: "Новости",
  adapt: "Адаптация",
} as const;
type Route = keyof typeof routes;
const icons: Record<Route, IconName> = {
  day: "sun",
  news: "paper",
  adapt: "bars",
};
const listen = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const current = (): Route => {
  const key = location.hash.slice(1);
  return key === "news" || key === "adapt" ? key : "day";
};
export function App() {
  const route = useSyncExternalStore(listen, current),
    selected = useJournal((s) => s.data.selected),
    warning = useJournal((s) => s.warning),
    date = selected || dayKey();
  const [modal, setModal] = useState<ModalName | null>(null),
    [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    main = useRef<HTMLElement>(null),
    previous = useRef(route);
  function notify(s: string) {
    clearTimeout(timer.current);
    setMessage(s);
    timer.current = setTimeout(() => setMessage(""), 4400);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (previous.current !== route) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      previous.current = route;
    }
  }, [route]);
  const choose = async (key: string) => {
    await changeJournal((s) => {
      s.selected = key;
    });
    notify("Выбран день · " + prettyDay(key));
  };
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[195px_minmax(0,1fr)]">
      <a
        className="skip sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
          main.current?.scrollIntoView();
        }}
      >
        К содержанию
      </a>
      <aside className="flex flex-wrap items-center justify-between gap-3 bg-night px-4 py-4 text-white lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:px-5 lg:py-8">
        <a
          className="brand inline-flex items-center gap-2.5"
          href="#day"
          aria-label="Ритм дня, на главную"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-gold text-night">
            <Icon name="sun" size={24} />
          </span>
          <span className="font-display text-[22px] whitespace-nowrap font-bold tracking-tight">
            Ритм дня
          </span>
        </a>
        <nav
          aria-label="Разделы"
          className="order-last grid w-full grid-cols-3 gap-1 lg:order-0 lg:mt-12 lg:grid-cols-1"
        >
          {(Object.keys(routes) as Route[]).map((k) => (
            <a
              key={k}
              href={"#" + k}
              aria-current={route === k ? "page" : undefined}
              className="flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm text-slate-300 hover:bg-white/10 aria-[current=page]:bg-lilac aria-[current=page]:font-semibold aria-[current=page]:text-night lg:justify-start lg:px-3"
            >
              <Icon name={icons[k]} size={17} />
              {routes[k]}
            </a>
          ))}
        </nav>
        <button
          data-do="profile"
          className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-white hover:bg-white/10 lg:mt-auto"
          onClick={() => setModal("profile")}
        >
          <Icon name="user" />
          Профиль
        </button>
      </aside>
      <main
        id="content"
        className="mx-auto w-full max-w-[1460px] min-w-0 px-4 pt-6 pb-10 focus:outline-none sm:px-7 lg:px-10 lg:pt-9"
        ref={main}
        tabIndex={-1}
      >
        {warning && <p className="warning mb-3">{warning}</p>}
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
          <div>
            <p className="mb-1 text-[11px] font-bold tracking-[.18em] text-accent uppercase">
              {route === "day"
                ? "Личный альманах"
                : route === "news"
                  ? "Персональная лента"
                  : "Персонализация"}
            </p>
            <h1 className="font-display text-[clamp(2.6rem,4vw,4.2rem)] leading-none tracking-[-.045em]">
              {route === "news"
                ? "Новости для вас"
                : route === "adapt"
                  ? "Адаптация ленты"
                  : "Мой день"}
            </h1>
          </div>
          {route === "day" ? (
            <p className="flex items-center gap-2 text-sm text-muted first-letter:uppercase">
              <Icon name="calendar" size={17} />
              {asDate(date).toLocaleDateString("ru-RU", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          ) : route === "news" ? (
            <a className="soft-btn" href="#adapt">
              <Icon name="bars" size={16} />
              Как устроена лента
            </a>
          ) : null}
        </header>
        {route === "day" ? (
          <div className="page-grid dashboard">
            <Affirmation date={date} />
            <Calendar date={date} onDay={choose} />
            <Habits
              date={date}
              onDay={choose}
              open={setModal}
              notify={notify}
            />
            <Rituals open={setModal} />
            <News preview open={setModal} notify={notify} />
          </div>
        ) : route === "news" ? (
          <div className="page-grid items-start">
            <News open={setModal} notify={notify} />
            <aside className="space-y-4">
              <Interests open={setModal} />
              <Card>
                <Heading>Источники</Heading>
                <p className="explain">
                  Научные публикации N + 1 и тематические новости Ленты.ру.
                  Заголовок откроет оригинал в новой вкладке.
                </p>
              </Card>
            </aside>
          </div>
        ) : (
          <Adaptation open={setModal} />
        )}
      </main>
      {modal && (
        <Dialogs
          kind={modal}
          date={date}
          open={setModal}
          close={() => setModal(null)}
          notify={notify}
        />
      )}
      <div
        role="status"
        aria-live="polite"
        id="toast"
        className="pointer-events-none fixed bottom-4 left-1/2 z-20 w-max max-w-[calc(100%-24px)] -translate-x-1/2 rounded-xl bg-night px-4 py-2 text-sm text-white shadow-lg empty:hidden"
      >
        {message}
      </div>
    </div>
  );
}
