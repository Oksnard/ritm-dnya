import { useRef, useState, type RefObject } from "react";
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

const monthName = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
});
function DayEdition({
  date,
  requestDate,
}: {
  date: string;
  requestDate: (button: HTMLButtonElement) => void;
}) {
  const d = asDate(date);
  const month = monthName
    .formatToParts(d)
    .find((part) => part.type === "month")?.value;
  return (
    <header className="day-edition hero">
      <div className="date-leaf">
        <time dateTime={date} className="folio-date">
          <span className="folio-number">{d.getDate()}</span>
          <span className="folio-month">
            {month}
            <small>
              {d.toLocaleDateString("ru-RU", { weekday: "long" })},{" "}
              {d.getFullYear()}
            </small>
          </span>
        </time>
        <button
          className="date-jump"
          data-do="choose-date"
          onClick={(event) => requestDate(event.currentTarget)}
        >
          <Icon name="calendar" size={16} /> Выбрать дату
        </button>
      </div>
      <img
        className="woodcut"
        src="/assets/river-print.jpg"
        width="1080"
        height="720"
        fetchPriority="high"
        alt=""
      />
      <div className="daily-quote">
        <span className="quote-rule" aria-hidden="true">
          “
        </span>
        <div>
          <h2>{stablePick(date, AFFIRMATIONS)}</h2>
          <p>
            Установка дня <span>/</span> Развлекательный формат
          </p>
        </div>
      </div>
    </header>
  );
}
function Calendar({
  date,
  onDay,
  activeDay,
}: {
  date: string;
  onDay: (key: string) => void;
  activeDay: RefObject<HTMLButtonElement | null>;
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
  const cellCount = Math.ceil((leading + days) / 7) * 7;
  const first = dayKey(new Date(y, m, 1 - leading, 12));
  const last = dayKey(new Date(y, m, cellCount - leading, 12));
  const focusKey = date >= first && date <= last ? date : dayKey(month);
  const choose = (key: string) => {
    setBrowse({ anchor: key, offset: 0 });
    onDay(key);
  };
  return (
    <Card className="calendar">
      <h2 className="sr-only">Календарь</h2>
      <div className="month flex items-center justify-between gap-2">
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
      <div className="date-grid">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
          <span key={d} className="weekday">
            {d}
          </span>
        ))}
        {Array.from({ length: cellCount }, (_, i) => {
          const d = new Date(y, m, i - leading + 1, 12),
            k = dayKey(d),
            current = k === date,
            done = Boolean(marks[k]?.length),
            out = m !== d.getMonth();
          return (
            <button
              key={k}
              className={"day " + (current ? "selected" : out ? "outside" : "")}
              ref={k === focusKey ? activeDay : undefined}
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
        <span className="marks-key">Есть отметки</span>
        <button
          className="text-btn"
          data-do="today"
          onClick={() => choose(dayKey())}
        >
          Сегодня
        </button>
      </div>
    </Card>
  );
}
function Habits({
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
      <div className="progress-label">
        <span>Выполнено за день</span>
        <strong>
          {done.length} из {habits.length}
        </strong>
      </div>
      <progress
        className="day-progress"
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
        habits.map((h) => (
          <button
            key={h.id}
            className="habit-row"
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
            <span className="habit-check">
              {done.includes(h.id) && <Icon name="check" size={16} />}
            </span>
            <span className="habit-name">{h.name}</span>
            <Icon name={h.icon === "water" ? "drop" : h.icon} size={19} />
          </button>
        ))
      ) : (
        <p>Добавьте первую привычку.</p>
      )}
      <div className="habit-footer">
        <button
          className="text-btn"
          data-do="history"
          aria-expanded={history}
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
function Rituals({ open }: { open: OpenModal }) {
  return (
    <Card className="rituals">
      <Heading
        action={<span className="format-note">Развлекательный формат</span>}
      >
        Символы дня
      </Heading>
      <div className="ritual-list">
        {rituals.map(([kind, icon, title, sub]) => (
          <button
            key={kind}
            data-do={kind}
            onClick={() => open(kind)}
            className="ritual-link"
          >
            <span className="ritual-symbol">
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

export function DayPlanner({
  date,
  onDay,
  open,
  notify,
}: {
  date: string;
  onDay: (key: string) => Promise<void>;
  open: OpenModal;
  notify: (message: string) => void;
}) {
  const activeDay = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  function requestDate(button: HTMLButtonElement) {
    opener.current = button;
    activeDay.current?.focus({ preventScroll: true });
    activeDay.current?.closest("section")?.scrollIntoView({ block: "center" });
  }
  async function selectDate(key: string) {
    const button = opener.current;
    opener.current = null;
    await onDay(key);
    button?.focus();
  }
  return (
    <>
      <h1 className="sr-only">Мой день</h1>
      <DayEdition date={date} requestDate={requestDate} />
      <div className="planner">
        <Habits date={date} onDay={onDay} open={open} notify={notify} />
        <div
          className="month-pane"
          onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
              opener.current = null;
          }}
        >
          <Calendar date={date} onDay={selectDate} activeDay={activeDay} />
        </div>
        <Rituals open={open} />
      </div>
    </>
  );
}
