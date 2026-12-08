import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useJournal, changeJournal } from "./state/journal";
import { dayKey } from "./state/model";
import { Icon } from "./ui/Icon";
import { Card, Heading, prettyDay, type ModalName } from "./ui/common";
import { DayPlanner } from "./features/Day";
import { News, Interests, Adaptation } from "./features/News";
import { Dialogs } from "./features/Dialogs";
const routes = {
  day: "Мой день",
  news: "Новости",
  adapt: "Адаптация",
} as const;
type Route = keyof typeof routes;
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
    <div className="min-h-dvh">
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
      <header className="masthead">
        <div className="measure mast-inner">
          <a className="brand" href="#day" aria-label="Ритм дня, на главную">
            <img src="/assets/sun.svg" width="38" height="38" alt="" />
            Ритм дня
          </a>
          <nav aria-label="Разделы">
            {(Object.keys(routes) as Route[]).map((k) => (
              <a
                key={k}
                href={"#" + k}
                aria-current={route === k ? "page" : undefined}
              >
                {routes[k]}
              </a>
            ))}
          </nav>
          <button
            data-do="profile"
            className="profile-link"
            onClick={() => setModal("profile")}
          >
            <Icon name="user" size={17} />
            Профиль
          </button>
        </div>
      </header>
      <main id="content" className="measure content" ref={main} tabIndex={-1}>
        {warning && <p className="warning mb-3">{warning}</p>}
        {route === "day" ? (
          <>
            <DayPlanner
              date={date}
              onDay={choose}
              open={setModal}
              notify={notify}
            />
            <News preview open={setModal} notify={notify} />
          </>
        ) : route === "news" ? (
          <>
            <header className="section-title">
              <h1>Новости для вас</h1>
              <a className="text-btn" href="#adapt">
                <Icon name="bars" size={17} />
                Как устроена лента
              </a>
            </header>
            <div className="page-grid items-start">
              <News open={setModal} notify={notify} />
              <aside className="section-stack">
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
          </>
        ) : (
          <>
            <header className="section-title">
              <h1>Адаптация ленты</h1>
            </header>
            <Adaptation open={setModal} />
          </>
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
      <div role="status" aria-live="polite" id="toast" className="toast">
        {message}
      </div>
    </div>
  );
}
