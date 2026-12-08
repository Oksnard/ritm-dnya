import { icon } from "./icons.mjs";
import {
  TOPICS,
  weights,
  ranked,
  stablePick,
  AFFIRMATIONS,
  asDate,
  dayKey,
} from "./model.mjs";

export const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const fmt = (date, options) =>
  new Intl.DateTimeFormat("ru-RU", options).format(date);
export const prettyDay = (key) =>
  fmt(asDate(key), { day: "numeric", month: "long" });
export const signed = (n) => (n > 0 ? "+" + n : String(n));
const cap = (str) => str.charAt(0).toUpperCase() + str.slice(1);
const monthLabel = (date) =>
  cap(fmt(date, { month: "long", year: "numeric" }).replace(/\s*г\.$/, ""));
const tag = (text, ic) =>
  `<span class="overline">${icon(ic, 15)}${text}</span>`;

function calendar({ state, date, month }) {
  const offset = (month.getDay() + 6) % 7,
    year = month.getFullYear(),
    m = month.getMonth();
  const total = new Date(year, m + 1, 0).getDate();
  const cells = Array.from(
    { length: Math.ceil((offset + total) / 7) * 7 },
    (_, i) => {
      const d = new Date(year, m, i - offset + 1, 12),
        k = dayKey(d),
        today = k === dayKey(),
        chosen = k === date;
      return `<button class="day${d.getMonth() !== m ? " outside" : ""}${chosen ? " selected" : ""}${today ? " today" : ""}" data-do="day" data-key="${k}" aria-label="${prettyDay(k)} ${d.getFullYear()}${state.marks[k]?.length ? ", есть отметки" : ""}" aria-pressed="${chosen}" ${today ? 'aria-current="date"' : ""}>${d.getDate()}${state.marks[k]?.length ? "<b></b>" : ""}</button>`;
    },
  ).join("");
  return `<section class="card calendar"><div class="section-title"><h2>Календарь</h2>${icon("calendar", 21)}</div>
  <div class="month"><strong>${monthLabel(month)}</strong><div><button class="icon-btn" data-do="month" data-key="-1" aria-label="Предыдущий месяц">${icon("left", 16)}</button><button class="icon-btn" data-do="month" data-key="1" aria-label="Следующий месяц">${icon("right", 16)}</button></div></div>
  <div class="week">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => `<span>${d}</span>`).join("")}</div>
  <div class="days">${cells}</div><div class="calendar-foot"><span><i class="dot"></i>Есть отметки</span><button class="text-btn" data-do="today">Сегодня ${icon("arrow", 14)}</button></div></section>`;
}
function hero(date) {
  return `<section class="hero"><div>${tag("Установка дня", "sun")}<h2>${esc(stablePick(date, AFFIRMATIONS))}</h2><small>Развлекательный формат</small></div></section>`;
}
function habits({ state, date, history }) {
  const done = state.marks[date] || [];
  const items = state.habits
    .map((h, i) => {
      const checked = done.includes(h.id);
      return `<button data-do="mark" data-key="${esc(h.id)}" class="habit-row${checked ? " done" : ""}" aria-pressed="${checked}"><span class="habit-symbol color-${i % 3}">${icon(h.icon, 19)}</span><span>${esc(h.name)}</span><span class="check">${checked ? icon("check", 14) : ""}</span></button>`;
    })
    .join("");
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = asDate(date);
    d.setDate(d.getDate() - 6 + i);
    return dayKey(d);
  });
  const table = () =>
    `<div class="table-wrap"><table class="history"><caption>Выполнение за семь дней до ${prettyDay(date)} включительно</caption><thead><tr><th>Привычка</th>${dates.map((k) => `<th scope="col"><button data-do="day" data-key="${k}" aria-label="Открыть ${prettyDay(k)}">${asDate(k).getDate()}</button></th>`).join("")}</tr></thead><tbody>${state.habits.map((h) => `<tr><th scope="row">${esc(h.name)}</th>${dates.map((k) => `<td aria-label="${state.marks[k]?.includes(h.id) ? "Выполнено" : "Без отметки"}">${state.marks[k]?.includes(h.id) ? "●" : "·"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<section class="card habits"><div class="section-title"><h2>Привычки</h2><button class="soft-btn" data-do="add">${icon("plus", 15)}Добавить</button></div>
  <div class="progress-label"><span>Выполнено за день</span><strong>${done.length} из ${state.habits.length}</strong></div><div class="track"><i style="width:${state.habits.length ? (100 * done.length) / state.habits.length : 0}%"></i></div>
  ${history ? table() : `<div class="habit-list">${items || "<p>Добавьте первую привычку.</p>"}</div>`}
  <div class="habit-foot"><button data-do="history" class="text-btn">${icon(history ? "habit" : "history", 15)}${history ? "К отметкам дня" : "История привычек"}</button><span>${prettyDay(date)}</span></div></section>`;
}
function rituals() {
  const actions = [
    ["horoscope", "stars", "Гороскоп", "По знаку зодиака"],
    ["tarot", "cards", "Карта Таро", "Вытянуть карту"],
    ["dice", "dice", "Кубик", "Бросить кубик"],
  ];
  return `<section class="card rituals"><div class="section-title"><h2>Символы дня</h2>${icon("stars", 22)}</div><p class="sub">Развлекательный формат</p><div>${actions.map(([key, ic, label, info], i) => `<button data-do="${key}" class="ritual-row"><span class="ritual-symbol tone-${i}">${icon(ic, 25)}</span><span><strong>${label}</strong><small>${info}</small></span>${icon("right", 16)}</button>`).join("")}</div></section>`;
}
function feedStatus(feed) {
  if (feed.loading)
    return '<p class="statusline" role="status">Загружаем новости из RSS…</p>';
  if (feed.error)
    return `<div class="warning">Не удалось связаться с сервером. <button data-do="reload">Повторить</button></div>`;
  if (!feed.sources.length) return "";
  const fallback = feed.sources.filter((s) => s.status !== "live");
  if (fallback.length)
    return `<div class="warning">${feed.offline ? "Включён режим архива." : "Источник недоступен."} ${fallback.map((s) => `${esc(s.name)} — ${s.status === "cached" ? "последняя загрузка" : "архив"} от ${fmt(new Date(s.asOf), { day: "numeric", month: "short", year: "numeric" })}`).join(". ")}. <button data-do="reload">Обновить</button></div>`;
  return `<p class="statusline"><i class="dot"></i>RSS обновлён в ${fmt(new Date(feed.sources[0].asOf), { hour: "2-digit", minute: "2-digit" })}</p>`;
}
function articleRows(ctx, limit) {
  const { feed, state } = ctx,
    all = ranked(feed.articles, state);
  const items = limit ? all.slice(0, limit) : all;
  if (!items.length)
    return feed.loading || feed.error
      ? ""
      : '<p class="empty">В источниках пока нет новостей по доступным темам.</p>';
  const w = weights(state);
  return `<div class="articles">${items
    .map((a, i) => {
      const r = w[a.topic],
        vote = state.votes[a.url]?.value,
        index = feed.articles.indexOf(a);
      return `<article class="article"><div class="article-top"><span class="topic t-${a.topic}">${esc(TOPICS[a.topic])}</span><span>${esc(a.source)}</span><span>${fmt(new Date(a.date), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
    <h3><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.title)} ${icon("external", 16)}</a></h3>
    <div class="article-foot"><details><summary>Почему №${i + 1}?</summary><p>Интересы ${signed(r.interest)}, оценки ${signed(r.learned)}. Итого ${signed(r.score)}. При равном балле выше свежая публикация.</p></details>
    <div class="votes"><button data-do="vote" data-key="${index}:1" aria-label="Интересно" aria-pressed="${vote === 1}" title="Интересно">${icon("like", 15)}</button><button data-do="vote" data-key="${index}:-1" aria-label="Не интересно" aria-pressed="${vote === -1}" title="Не интересно">${icon("like", 15)}</button></div></div></article>`;
    })
    .join("")}</div>`;
}
function news(ctx, preview) {
  return `<section class="card news"><div class="section-title"><h2>${preview ? "Новости для вас" : "Подборка"}</h2>${preview ? '<a class="text-btn" href="#news">Вся лента ' + icon("arrow", 15) + "</a>" : '<button class="soft-btn" data-do="profile">' + icon("sliders", 15) + "Интересы</button>"}</div>${feedStatus(ctx.feed)}${articleRows(ctx, preview ? 3 : 0)}</section>`;
}
function topicPanel(state) {
  return `<section class="card"><div class="section-title"><h2>Мои интересы</h2>${icon("sliders", 20)}</div><div class="pills">${state.profile.interests.map((t) => `<span class="topic t-${t}">${esc(TOPICS[t])}</span>`).join("") || '<p class="sub">Выберите темы, чтобы поднять их в ленте.</p>'}</div><button class="text-btn" data-do="profile">Изменить интересы ${icon("arrow", 14)}</button></section>`;
}
function adapt(ctx) {
  const { state } = ctx,
    w = weights(state),
    votes = Object.entries(state.votes).reverse();
  return `<div class="layout"><div class="column"><section class="card"><div class="section-title"><h2>Веса тем</h2>${icon("bars", 21)}</div>
  <p class="explain">Выбранный интерес даёт +3. Каждая оценка добавляет +2 или −2 к весу темы. Сумма оценок ограничена диапазоном от −6 до +6.</p>
  <div class="table-wrap"><table class="weights"><thead><tr><th>Тема</th><th>Интерес</th><th>Оценки</th><th>Итого</th></tr></thead><tbody>${Object.entries(
    w,
  )
    .map(
      ([t, r]) =>
        `<tr><th>${TOPICS[t]}</th><td>${signed(r.interest)}</td><td>${signed(r.learned)}</td><td><strong>${signed(r.score)}</strong></td></tr>`,
    )
    .join("")}</tbody></table></div></section>
  <section class="card"><div class="section-title"><h2>Ваши оценки</h2><button class="soft-btn" data-do="reset" ${votes.length ? "" : "disabled"}>${icon("refresh", 15)}Сбросить</button></div>
  ${votes.length ? votes.map(([url, v]) => `<div class="signal"><span class="topic t-${v.topic}">${TOPICS[v.topic]}</span><p>${esc(v.title)}</p><small>${v.value === 1 ? "Интересно · +2" : "Не интересно · −2"}</small></div>`).join("") : '<p class="empty">Оцените статью в новостях. Здесь появятся её название, тема и вклад в подборку.</p>'}</section></div>
  <aside class="column">${topicPanel(state)}<div class="card"><h2>Порядок ленты</h2><p class="explain">Сначала идут темы с большим итоговым баллом. Внутри них статьи упорядочены по времени публикации.</p><a href="#news" class="text-btn">Посмотреть подборку ${icon("arrow", 14)}</a></div></aside></div>`;
}
export function page(ctx) {
  const { route, date } = ctx;
  const title = {
    day: "Мой день",
    news: "Новости для вас",
    adapt: "Адаптация ленты",
  }[route];
  const kicker =
    route === "day"
      ? "Личный альманах"
      : route === "news"
        ? "Персональная лента"
        : "Персонализация";
  const dateText = cap(
    fmt(asDate(date), {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).replace(/\s*г\.$/, ""),
  );
  const top = `<div class="page-head"><div><div class="kicker"><i></i>${kicker}</div><h1>${title}</h1></div>
  ${route === "day" ? `<div class="date-pill">${icon("calendar", 16)}${dateText}</div>` : route === "news" ? '<a class="soft-btn" href="#adapt">' + icon("bars", 16) + "Как устроена лента</a>" : ""}</div>`;
  if (route === "adapt") return top + adapt(ctx);
  if (route === "news")
    return (
      top +
      `<div class="layout"><div>${news(ctx, false)}</div><aside class="column">${topicPanel(ctx.state)}<section class="card"><h2>Источники</h2><p class="explain">Научные публикации N + 1 и тематические новости Ленты.ру. Заголовок откроет оригинал в новой вкладке.</p><button class="text-btn" data-do="reload">${icon("refresh", 15)}Обновить ленту</button></section></aside></div>`
    );
  return (
    top +
    `<div class="dashboard">${hero(date)}${calendar(ctx)}${habits(ctx)}${rituals()}${news(ctx, true)}</div>`
  );
}
