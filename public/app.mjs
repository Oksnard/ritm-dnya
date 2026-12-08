import { icon } from "./icons.mjs";
import { page, esc, prettyDay, signed } from "./views.mjs";
import {
  TOPICS,
  STORAGE_KEY,
  defaults,
  asDate,
  dayKey,
  validDay,
  birthdayError,
  age,
  zodiac,
  weights,
  ranked,
  react,
  toggleMark,
  addHabit,
  stablePick,
  randomInt,
  HOROSCOPES,
  CARDS,
} from "./model.mjs";

const main = document.querySelector("main"),
  dialog = document.querySelector("dialog"),
  body = document.querySelector("#modal-body");
document.querySelector('[data-icon="user"]').outerHTML = icon("user", 16);
let storageWarning = "",
  timer,
  state = read(),
  date = validDay(state.selected) ? state.selected : dayKey();
let month = startMonth(date),
  history = false,
  offers = [],
  returnAction = "",
  feed = { loading: true, error: false, articles: [], sources: [] };
function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults();
    const s = JSON.parse(raw);
    if (
      s.version !== 1 ||
      !Array.isArray(s.habits) ||
      !Array.isArray(s.profile?.interests) ||
      !s.votes ||
      !s.marks ||
      !s.draws
    )
      throw Error();
    return s;
  } catch {
    storageWarning =
      "Не удалось прочитать локальные данные. Открыта временная сессия.";
    return defaults();
  }
}
function persist(change) {
  // Read other tabs' latest state before applying this interaction.
  if (!storageWarning) state = read();
  const result = change(state);
  try {
    if (!storageWarning)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageWarning =
      "Браузер заблокировал сохранение. Изменения действуют до перезагрузки.";
  }
  render();
  return result;
}
function startMonth(key) {
  const d = asDate(key);
  d.setDate(1);
  return d;
}
function route() {
  return ["news", "adapt"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "day";
}
function render() {
  const cur = route(),
    active = document.activeElement,
    focusAction = active?.dataset.do,
    focusKey = active?.dataset.key;
  main.innerHTML =
    (storageWarning ? `<p class="warning">${esc(storageWarning)}</p>` : "") +
    page({ state, date, month, history, route: cur, feed });
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + cur) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (focusAction && !active.isConnected) {
    const target = [...main.querySelectorAll("[data-do]")].find(
      (b) => b.dataset.do === focusAction && b.dataset.key === focusKey,
    );
    target?.focus({ preventScroll: true });
  }
}
function toast(message) {
  const t = document.querySelector("#toast");
  t.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => {
    t.textContent = "";
  }, 4400);
}
function chooseDay(key) {
  if (!validDay(key)) return;
  date = key;
  month = startMonth(key);
  persist((s) => {
    s.selected = key;
  });
  toast("Выбран день · " + prettyDay(key));
}
function modal(title, content) {
  body.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2><button class="icon-btn" data-do="close" aria-label="Закрыть">${icon("close", 17)}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}
const primary = (action, label) =>
  `<button class="primary" data-do="${action}">${label}</button>`;
function birthDetails(birth) {
  if (!birth || birthdayError(birth))
    return "Дата рождения определяет возраст и знак зодиака.";
  const n = age(birth);
  const unit = new Intl.PluralRules("ru").select(n);
  return `${n} ${unit === "one" ? "год" : unit === "few" ? "года" : "лет"} · ${zodiac(birth)}`;
}
function openProfile(next = "") {
  returnAction = next;
  modal(
    "Мой профиль",
    `<form id="profile-form" novalidate>
  <label class="field">Дата рождения<input type="date" name="birth" min="1900-01-01" max="${dayKey()}" value="${esc(state.profile.birth)}" aria-describedby="birth-hint profile-error"></label>
  <p class="field-note" id="birth-hint">${birthDetails(state.profile.birth)}</p>
  <fieldset><legend>Интересы</legend><div class="chips">${Object.entries(TOPICS)
    .map(
      ([v, n]) =>
        `<label><input type="checkbox" name="interest" value="${v}" ${state.profile.interests.includes(v) ? "checked" : ""}><span>${n}</span></label>`,
    )
    .join("")}</div></fieldset>
  <p class="field-note">Каждая выбранная тема получает +3 в ленте. Профиль хранится в этом браузере.</p><p id="profile-error" class="error" role="alert"></p>
  <div class="form-actions"><button class="primary" type="submit">Сохранить профиль</button></div></form>`,
  );
}
function openHabit() {
  modal(
    "Новая привычка",
    `<form id="habit-form"><label class="field">Название<input name="habit" autocomplete="off" maxlength="60" placeholder="Например, сделать разминку" required></label>
  <p class="field-note">Привычка появится в списке. Выполнение отмечается отдельно для каждого дня.</p><p id="habit-error" class="error" role="alert"></p><div class="form-actions"><button class="primary">Добавить привычку</button></div></form>`,
  );
  body.querySelector("input").focus();
}
function horoscope() {
  const birth = state.profile.birth;
  if (!birth || birthdayError(birth)) {
    modal(
      "Гороскоп",
      `<p class="sub">Развлекательный формат · ${prettyDay(date)}</p><p class="explain">Укажите дату рождения в профиле, чтобы открыть гороскоп своего знака.</p>${primary("birth-for-horoscope", "Заполнить профиль")}`,
    );
    return;
  }
  const sign = zodiac(birth);
  modal(
    "Гороскоп",
    `<p class="sub">Развлекательный формат · ${prettyDay(date)}</p><div class="reading">${icon("stars", 35)}<h3>${sign}</h3><p>${stablePick(date + sign, HOROSCOPES)}</p></div>`,
  );
}
function tarot() {
  const card = state.draws[date]?.card;
  const intro = `<p class="sub">Развлекательный формат · ${prettyDay(date)}</p>`;
  if (Number.isInteger(card)) {
    modal(
      "Карта Таро",
      intro +
        `<div class="reading">${icon("cards", 39)}<h3>${CARDS[card][0]}</h3><p>${CARDS[card][1]}</p></div><p class="field-note">Ваша карта сохранена для выбранного дня.</p>`,
    );
    return;
  }
  const deck = CARDS.map((_, i) => i);
  offers = Array.from(
    { length: 3 },
    () => deck.splice(randomInt(deck.length), 1)[0],
  );
  modal(
    "Карта Таро",
    intro +
      `<p class="explain">Выберите одну из трёх карт. Для каждого дня сохраняется одна карта.</p><div class="card-choices">${offers.map((_, i) => `<button data-do="pick" data-key="${i}" aria-label="Выбрать карту ${i + 1}">${icon("star", 32)}</button>`).join("")}</div>`,
  );
}
function dice() {
  const n = state.draws[date]?.die;
  const dots = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  modal(
    "Кубик",
    `<p class="sub">Развлекательный формат · ${prettyDay(date)}</p>${n ? `<div class="reading"><div class="die" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i class="${dots[n].includes(i) ? "on" : ""}"></i>`).join("")}</div><h3>Выпало ${n}</h3></div>` : ""}<p class="explain">Бросайте сколько угодно. Для выбранного дня сохраняется последний результат.</p>${primary("roll", n ? "Бросить ещё раз" : "Бросить кубик")}`,
  );
}
async function loadFeed() {
  if (feed.pending) return;
  feed = { ...feed, loading: true, pending: true, error: false };
  render();
  try {
    const response = await fetch("api/news", {
      signal: AbortSignal.timeout(18000),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!Array.isArray(data.articles) || !Array.isArray(data.sources))
      throw Error();
    feed = {
      ...data,
      articles: data.articles.filter(
        (a) => Object.hasOwn(TOPICS, a.topic) && /^https:\/\//.test(a.url),
      ),
      loading: false,
      error: false,
    };
  } catch {
    feed = { ...feed, loading: false, pending: false, error: true };
  }
  render();
}
function vote(key) {
  const [index, val] = key.split(":").map(Number),
    article = feed.articles[index];
  if (!article || ![1, -1].includes(val)) return;
  let before, after, oldPos, newPos;
  persist((s) => {
    before = weights(s)[article.topic].score;
    oldPos = ranked(feed.articles, s).indexOf(article) + 1;
    react(s, article, val);
    after = weights(s)[article.topic].score;
    newPos = ranked(feed.articles, s).indexOf(article) + 1;
  });
  toast(
    `${TOPICS[article.topic]} · вес ${signed(before)} → ${signed(after)} · место ${oldPos} → ${newPos}`,
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-do]");
  if (!b) return;
  const key = b.dataset.key;
  switch (b.dataset.do) {
    case "day":
      chooseDay(key);
      break;
    case "today":
      chooseDay(dayKey());
      break;
    case "month":
      month = new Date(
        month.getFullYear(),
        month.getMonth() + Number(key),
        1,
        12,
      );
      render();
      break;
    case "profile":
      openProfile();
      break;
    case "close":
      dialog.close();
      break;
    case "add":
      openHabit();
      break;
    case "history":
      history = !history;
      render();
      break;
    case "mark":
      persist((s) => toggleMark(s, date, key));
      toast(
        state.marks[date]?.includes(key)
          ? "Выполнение отмечено · " + prettyDay(date)
          : "Отметка снята · " + prettyDay(date),
      );
      break;
    case "reload":
      loadFeed();
      break;
    case "vote":
      vote(key);
      break;
    case "horoscope":
      horoscope();
      break;
    case "birth-for-horoscope":
      openProfile("horoscope");
      break;
    case "tarot":
      tarot();
      break;
    case "pick":
      persist((s) => {
        const d = (s.draws[date] ??= {});
        d.card ??= offers[Number(key)];
      });
      tarot();
      break;
    case "dice":
      dice();
      break;
    case "roll":
      persist((s) => {
        const d = (s.draws[date] ??= {});
        d.die = randomInt(6) + 1;
      });
      dice();
      body.querySelector("[data-do=roll]").focus();
      break;
    case "reset":
      modal(
        "Сбросить оценки?",
        `<p class="explain">Все сохранённые оценки статей будут удалены. Подборка пересчитается по интересам профиля.</p><div class="form-actions"><button class="outline-btn" data-do="close">Отмена</button>${primary("confirm-reset", "Сбросить оценки")}</div>`,
      );
      break;
    case "confirm-reset":
      persist((s) => {
        s.votes = {};
      });
      dialog.close();
      toast("Оценки сброшены. Веса пересчитаны.");
      break;
  }
});
body.addEventListener("input", (e) => {
  if (e.target.name === "birth") {
    document.querySelector("#birth-hint").textContent = birthDetails(
      e.target.value,
    );
    document.querySelector("#profile-error").textContent = "";
  }
});
body.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    data = new FormData(f);
  if (f.id === "profile-form") {
    const birth = String(data.get("birth") || "");
    const invalid = f.elements.birth.validity.badInput
      ? "Введите полную дату рождения."
      : birth
        ? birthdayError(birth)
        : returnAction
          ? "Укажите дату рождения для гороскопа."
          : "";
    if (invalid) {
      document.querySelector("#profile-error").textContent = invalid;
      f.elements.birth.focus();
      return;
    }
    persist((s) => {
      s.profile = {
        birth,
        interests: data
          .getAll("interest")
          .filter((x) => Object.hasOwn(TOPICS, x)),
      };
    });
    if (returnAction === "horoscope") {
      returnAction = "";
      horoscope();
    } else dialog.close();
    toast("Профиль сохранён. Подборка пересчитана.");
  } else if (f.id === "habit-form") {
    const name = String(data.get("habit") || "");
    const error = persist((s) => addHabit(s, name, crypto.randomUUID()));
    if (error) {
      document.querySelector("#habit-error").textContent = error;
      return;
    }
    dialog.close();
    history = false;
    render();
    toast("Привычка добавлена");
  }
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY || e.key === null) {
    state = read();
    render();
  }
});
render();
loadFeed();
