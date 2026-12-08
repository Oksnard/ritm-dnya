import { useState } from "react";
import { useJournal, changeJournal } from "../state/journal";
import {
  asDate,
  dayKey,
  stablePick,
  AFFIRMATIONS,
  toggleMark,
} from "../state/model";
import { Action, Card, Heading, prettyDay, type OpenModal } from "../ui/common";
import { Icon, type IconName } from "../ui/Icon";

export function Affirmation({ date }: { date: string }) {
  return (
    <section className="hero relative isolate flex min-h-64 flex-col justify-between overflow-hidden rounded-2xl bg-night p-6 text-white md:p-8">
      <img
        className="absolute inset-0 -z-20 size-full object-cover object-[62%_50%]"
        src="/assets/orbit.jpg"
        alt=""
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-night/95 via-night/55 to-transparent" />
      <p className="flex items-center gap-2 text-xs font-bold tracking-widest text-gold uppercase">
        <Icon name="sun" size={17} />
        Установка дня
      </p>
      <h2 className="my-6 max-w-[74%] text-balance font-display text-[clamp(2rem,3vw,3rem)] leading-[1.06]">
        {stablePick(date, AFFIRMATIONS)}
      </h2>
      <small className="text-xs text-white/80">Развлекательный формат</small>
    </section>
  );
}
export function Calendar({
  date,
  onDay,
}: {
  date: string;
  onDay: (key: string) => void;
}) {
  const marks = useJournal((s) => s.data.marks);
  const [browse, setBrowse] = useState({ anchor: date, offset: 0 });
  const offset = browse.anchor === date ? browse.offset : 0;
  const base = asDate(date),
    month = new Date(base.getFullYear(), base.getMonth() + offset, 1, 12),
    y = month.getFullYear(),
    m = month.getMonth();
  const leading = (month.getDay() + 6) % 7,
    days = new Date(y, m + 1, 0).getDate();
  const choose = (key: string) => {
    setBrowse({ anchor: key, offset: 0 });
    onDay(key);
  };
  return (
    <Card className="calendar">
      <Heading action={<Icon name="calendar" />}>Календарь</Heading>
      <div className="month mt-3 flex items-center justify-between">
        <strong className="capitalize">
          {month
            .toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
            .replace(/ г\.$/, "")
            .replace(/^./, (c) => c.toUpperCase())}
        </strong>
        <div className="flex gap-1">
          {([-1, 1] as const).map((n) => (
            <button
              key={n}
              className="icon-btn"
              data-do="month"
              data-key={n}
              aria-label={n === 1 ? "Следующий месяц" : "Предыдущий месяц"}
              onClick={() => setBrowse({ anchor: date, offset: offset + n })}
            >
              <Icon name={n === 1 ? "right" : "left"} size={15} />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 place-items-center text-center">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
          <span key={d} className="py-1 text-[11px] text-muted">
            {d}
          </span>
        ))}
        {Array.from({ length: Math.ceil((leading + days) / 7) * 7 }, (_, i) => {
          const d = new Date(y, m, i - leading + 1, 12),
            k = dayKey(d),
            current = k === date,
            done = Boolean(marks[k]?.length),
            out = m !== d.getMonth();
          return (
            <button
              key={k}
              className={
                "day relative grid h-8 w-9 place-items-center rounded-lg text-sm " +
                (current
                  ? "selected bg-accent font-bold text-white"
                  : out
                    ? "outside text-muted hover:bg-tint"
                    : "hover:bg-tint")
              }
              data-do="day"
              data-key={k}
              aria-label={`${prettyDay(k)} ${d.getFullYear()}${done ? ", есть отметки" : ""}`}
              aria-pressed={current}
              aria-current={k === dayKey() ? "date" : undefined}
              onClick={() => choose(k)}
            >
              {d.getDate()}
              {done && (
                <b className="absolute bottom-0.5 size-1 rounded-full bg-current" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-xs text-muted">
        <span>● Есть отметки</span>
        <button
          className="text-btn"
          data-do="today"
          onClick={() => choose(dayKey())}
        >
          Сегодня <Icon name="arrow" size={14} />
        </button>
      </div>
    </Card>
  );
}
export function Habits({
  date,
  open,
  onDay,
  notify,
}: {
  date: string;
  open: OpenModal;
  onDay: (key: string) => void;
  notify: (msg: string) => void;
}) {
  const habits = useJournal((s) => s.data.habits),
    marks = useJournal((s) => s.data.marks),
    done = marks[date] ?? [];
  const [history, setHistory] = useState(false);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = asDate(date);
    d.setDate(d.getDate() - 6 + i);
    return dayKey(d);
  });
  return (
    <Card className="habits">
      <Heading
        action={
          <Action command="add" icon="plus" onClick={() => open("habit")}>
            Добавить
          </Action>
        }
      >
        Привычки
      </Heading>
      <div className="progress-label mt-4 flex justify-between text-xs text-muted">
        <span>Выполнено за день</span>
        <strong>
          {done.length} из {habits.length}
        </strong>
      </div>
      <progress
        className="my-2 block h-1.5 w-full accent-accent"
        value={done.length}
        max={Math.max(1, habits.length)}
        aria-label="Выполнено за день"
      />
      {history ? (
        <div className="overflow-x-auto">
          <table className="history w-full text-center text-xs">
            <caption className="py-2 text-left">
              Неделя до {prettyDay(date)} включительно
            </caption>
            <thead>
              <tr>
                <th>Привычка</th>
                {week.map((k) => (
                  <th key={k}>
                    <button
                      data-do="day"
                      data-key={k}
                      aria-label={"Открыть " + prettyDay(k)}
                      onClick={() => onDay(k)}
                    >
                      {asDate(k).getDate()}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id}>
                  <th className="max-w-36 wrap-anywhere text-left font-medium">
                    {h.name}
                  </th>
                  {week.map((k) => (
                    <td
                      key={k}
                      aria-label={
                        marks[k]?.includes(h.id) ? "Выполнено" : "Без отметки"
                      }
                    >
                      {marks[k]?.includes(h.id) ? "●" : "·"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : habits.length ? (
        habits.map((h, i) => (
          <button
            key={h.id}
            className="habit-row flex min-h-12 w-full items-center gap-3 border-b border-line py-2 text-left hover:bg-cloud"
            data-do="mark"
            data-key={h.id}
            aria-pressed={done.includes(h.id)}
            onClick={async () => {
              const checked = await changeJournal((s) => {
                toggleMark(s, date, h.id);
                return s.marks[date]?.includes(h.id);
              });
              notify(
                (checked ? "Выполнение отмечено" : "Отметка снята") +
                  " · " +
                  prettyDay(date),
              );
            }}
          >
            <span
              className={
                "symbol " +
                [
                  "bg-cyan-100 text-cyan-900",
                  "bg-amber-100 text-amber-900",
                  "bg-violet-100 text-violet-900",
                ][i % 3]
              }
            >
              <Icon name={h.icon === "water" ? "drop" : h.icon} />
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">{h.name}</span>
            <span
              className={
                "grid size-6 shrink-0 place-items-center rounded-full border " +
                (done.includes(h.id)
                  ? "border-accent bg-accent text-white"
                  : "border-slate-400")
              }
            >
              {done.includes(h.id) && <Icon name="check" size={16} />}
            </span>
          </button>
        ))
      ) : (
        <p>Добавьте первую привычку.</p>
      )}
      <div className="mt-3 flex items-center justify-between">
        <button
          className="text-btn"
          data-do="history"
          onClick={() => setHistory((v) => !v)}
        >
          <Icon name="history" size={15} />
          {history ? "К отметкам дня" : "История привычек"}
        </button>
        <small className="text-muted">{prettyDay(date)}</small>
      </div>
    </Card>
  );
}
const rituals = [
  ["horoscope", "stars", "Гороскоп", "По знаку зодиака"],
  ["tarot", "cards", "Карта Таро", "Вытянуть карту"],
  ["dice", "dice", "Кубик", "Бросить кубик"],
] as const;
export function Rituals({ open }: { open: OpenModal }) {
  return (
    <Card className="rituals">
      <Heading action={<Icon name="stars" />}>Символы дня</Heading>
      <p className="mt-1 text-xs text-muted">Развлекательный формат</p>
      <div className="mt-4 divide-y divide-line">
        {rituals.map(([kind, icon, title, sub]) => (
          <button
            key={kind}
            data-do={kind}
            onClick={() => open(kind)}
            className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-cloud"
          >
            <span className="symbol bg-tint text-accent">
              <Icon name={icon as IconName} size={22} />
            </span>
            <span className="grow">
              <strong className="block">{title}</strong>
              <small className="text-muted">{sub}</small>
            </span>
            <Icon name="right" size={14} />
          </button>
        ))}
      </div>
    </Card>
  );
}
