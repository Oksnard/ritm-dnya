import type { Journal } from "./schema.ts";
import { topicIds, type Article, type Topic } from "../../shared/contracts.ts";
export const STORAGE_KEY = "ritm-dnya:v1";
export const PROFILE_BONUS = 3;
export const VOTE_STEP = 2;
export const LIMIT = 6;
export const defaults = (): Journal => ({
  version: 1,
  profile: { birth: "", interests: [] },
  habits: [
    { id: "water", name: "Выпить стакан воды", icon: "drop" },
    { id: "book", name: "Почитать 15 минут", icon: "book" },
    { id: "walk", name: "Выйти на прогулку", icon: "leaf" },
  ],
  marks: {},
  draws: {},
  votes: {},
  selected: "",
});

export function dayKey(date = new Date()) {
  const pad = (x: number) => String(x).padStart(2, "0");
  return [
    String(date.getFullYear()).padStart(4, "0"),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
}
export const asDate = (key: string) => new Date(key + "T12:00:00");
export function validDay(key: string) {
  return (
    typeof key === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    dayKey(asDate(key)) === key
  );
}
export function birthdayError(key: string, today = dayKey()) {
  if (!validDay(key)) return "Введите существующую дату рождения.";
  if (key > today) return "Дата рождения ещё не наступила.";
  if (key < "1900-01-01") return "Введите дату начиная с 1 января 1900 года.";
  return "";
}
export function age(birth: string, today = dayKey()) {
  return (
    Number(today.slice(0, 4)) -
    Number(birth.slice(0, 4)) -
    (today.slice(5) < birth.slice(5) ? 1 : 0)
  );
}
export function zodiac(birth: string) {
  const names = [
    "Козерог",
    "Водолей",
    "Рыбы",
    "Овен",
    "Телец",
    "Близнецы",
    "Рак",
    "Лев",
    "Дева",
    "Весы",
    "Скорпион",
    "Стрелец",
    "Козерог",
  ];
  const cutoffs = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22];
  const month = Number(birth.slice(5, 7)) - 1;
  return names[month + Number(Number(birth.slice(8)) >= cutoffs[month])];
}
export function weights(state: Journal) {
  const rows = Object.fromEntries(
    topicIds.map((t) => [
      t,
      {
        interest: state.profile.interests.includes(t) ? PROFILE_BONUS : 0,
        positive: 0,
        negative: 0,
        score: 0,
        learned: 0,
      },
    ]),
  ) as Record<
    Topic,
    {
      interest: number;
      positive: number;
      negative: number;
      score: number;
      learned: number;
    }
  >;
  for (const vote of Object.values(state.votes)) {
    if (rows[vote.topic] && [1, -1].includes(vote.value))
      rows[vote.topic][vote.value === 1 ? "positive" : "negative"]++;
  }
  for (const row of Object.values(rows)) {
    row.learned = Math.max(
      -LIMIT,
      Math.min(LIMIT, VOTE_STEP * (row.positive - row.negative)),
    );
    row.score = row.interest + row.learned;
  }
  return rows;
}
export function ranked(articles: Article[], state: Journal) {
  const w = weights(state);
  return [...articles].sort(
    (a, b) =>
      w[b.topic].score - w[a.topic].score ||
      Date.parse(b.date) - Date.parse(a.date) ||
      (a.url < b.url ? -1 : a.url > b.url ? 1 : 0),
  );
}
export function react(state: Journal, article: Article, value: 1 | -1) {
  if (state.votes[article.url]?.value === value)
    delete state.votes[article.url];
  else
    state.votes[article.url] = {
      topic: article.topic,
      title: article.title,
      value,
    };
}
export function toggleMark(state: Journal, day: string, id: string) {
  const marks = state.marks[day] || [];
  const updated = marks.includes(id)
    ? marks.filter((x) => x !== id)
    : [...marks, id];
  if (updated.length) state.marks[day] = updated;
  else delete state.marks[day];
}
export function addHabit(state: Journal, name: string, id: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || clean.length > 60)
    return "Введите название от 1 до 60 символов.";
  if (
    state.habits.some(
      (h) => h.name.toLocaleLowerCase("ru") === clean.toLocaleLowerCase("ru"),
    )
  )
    return "Такая привычка уже есть.";
  state.habits.push({ id, name: clean, icon: "sprout" });
  return "";
}
export function stablePick<T>(key: string, items: readonly T[]) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return items[(hash >>> 0) % items.length];
}
export function randomInt(max: number) {
  const ceiling = Math.floor(4294967296 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= ceiling);
  return buf[0] % max;
}
export const AFFIRMATIONS = [
  "Сегодня я двигаюсь в своём темпе.",
  "Большой путь начинается с малого шага.",
  "Я оставляю место для новых открытий.",
  "Я замечаю хорошее в простых вещах.",
  "Я могу начать с одного маленького дела.",
  "Сегодня у меня есть время остановиться и оглядеться.",
  "Каждый день я выбираю, чему уделить внимание.",
];
export const HOROSCOPES = [
  "Запишите идею, которая вернётся к вам дважды. Вечером будет интересно на неё взглянуть.",
  "Знакомая дорога сегодня приглашает свернуть за угол и заметить что-то новое.",
  "Выберите одно дело, которому хочется уделить спокойные полчаса.",
  "Разговор со старым другом может стать самым тёплым эпизодом дня.",
  "Попробуйте поменять порядок привычных дел и прислушаться к своему настроению.",
  "Сегодня хороший повод вернуться к книге, оставленной с закладкой.",
];
export const CARDS = [
  ["Солнце", "Заметьте то, что сегодня даёт вам энергию."],
  ["Звезда", "Найдите время для замысла, который давно вас вдохновляет."],
  ["Мир", "Отметьте дело, которое удалось довести до конца."],
  ["Маг", "Какой из уже знакомых инструментов пригодится сегодня?"],
  ["Отшельник", "Оставьте немного времени для тишины."],
  ["Сила", "Подумайте, где мягкость поможет больше, чем спешка."],
  ["Колесо Фортуны", "Попробуйте непривычный маршрут."],
  ["Умеренность", "Чередуйте усилие с небольшими паузами."],
];
