import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { TOPICS, topicIds, topicSchema } from "../../shared/contracts";
import { useJournal, changeJournal } from "../state/journal";
import {
  dayKey,
  birthdayError,
  age,
  zodiac,
  addHabit,
  stablePick,
  CARDS,
  HOROSCOPES,
  randomInt,
} from "../state/model";
import { Icon } from "../ui/Icon";
import { prettyDay, type ModalName, type OpenModal } from "../ui/common";

function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!,
      opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="m-auto max-h-[90dvh] w-[min(460px,calc(100%-24px))] rounded-2xl border border-line bg-paper text-ink shadow-2xl backdrop:bg-night/65"
    >
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="modal-title" className="font-display text-3xl">
            {title}
          </h2>
          <button
            className="icon-btn"
            data-do="close"
            aria-label="Закрыть"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function ProfileForm({
  required,
  onSave,
}: {
  required: boolean;
  onSave: () => void;
}) {
  const profile = useJournal((s) => s.data.profile);
  const schema = z.object({
    birth: z.string().superRefine((v, ctx) => {
      const error = v
        ? birthdayError(v)
        : required
          ? "Укажите дату рождения для гороскопа."
          : "";
      if (error) ctx.addIssue({ code: "custom", message: error });
    }),
    interests: z.array(topicSchema),
  });
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: profile, resolver: zodResolver(schema) });
  const birth = useWatch({ control, name: "birth" });
  const n = birth && !birthdayError(birth) ? age(birth) : null;
  const unit = n === null ? "" : new Intl.PluralRules("ru").select(n);
  return (
    <form
      id="profile-form"
      noValidate
      onSubmit={(e) => {
        const field = e.currentTarget.elements.namedItem(
          "birth",
        ) as HTMLInputElement;
        if (field.validity.badInput) {
          e.preventDefault();
          setError(
            "birth",
            { message: "Введите полную дату рождения." },
            { shouldFocus: true },
          );
          return;
        }
        void handleSubmit(async (values) => {
          await changeJournal((s) => {
            s.profile = values;
          });
          onSave();
        })(e);
      }}
    >
      <label className="field">
        Дата рождения
        <input
          type="date"
          min="1900-01-01"
          max={dayKey()}
          aria-invalid={Boolean(errors.birth)}
          aria-describedby="birth-hint profile-error"
          {...register("birth")}
        />
      </label>
      <p className="hint" id="birth-hint">
        {n === null
          ? "Дата рождения определяет возраст и знак зодиака."
          : `${n} ${unit === "one" ? "год" : unit === "few" ? "года" : "лет"} · ${zodiac(birth)}`}
      </p>
      <fieldset className="my-5">
        <legend className="mb-2 font-semibold">Интересы</legend>
        <div className="chips flex flex-wrap gap-2">
          {topicIds.map((t) => (
            <label key={t} className="cursor-pointer">
              <input
                {...register("interests")}
                className="peer sr-only"
                type="checkbox"
                value={t}
              />
              <span className="inline-block rounded-full border border-line px-3 py-1.5 peer-checked:border-accent peer-checked:bg-accent peer-checked:text-white peer-focus-visible:outline-2">
                {TOPICS[t]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="hint">
        Каждая выбранная тема получает +3 в ленте. Профиль хранится в этом
        браузере.
      </p>
      <p id="profile-error" className="error" role="alert">
        {errors.birth?.message || errors.interests?.message}
      </p>
      <div className="mt-4 flex justify-end">
        <button className="primary" disabled={isSubmitting}>
          Сохранить профиль
        </button>
      </div>
    </form>
  );
}
const habitForm = z.object({
  habit: z
    .string()
    .trim()
    .min(1, "Введите название от 1 до 60 символов.")
    .max(60, "Введите название от 1 до 60 символов."),
});
function HabitForm({ saved }: { saved: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { habit: "" },
    resolver: zodResolver(habitForm),
  });
  return (
    <form
      id="habit-form"
      onSubmit={handleSubmit(async (v) => {
        const error = await changeJournal((s) =>
          addHabit(s, v.habit, crypto.randomUUID()),
        );
        if (error) setError("habit", { message: error }, { shouldFocus: true });
        else saved();
      })}
    >
      <label className="field">
        Название
        <input
          data-autofocus
          {...register("habit")}
          required
          maxLength={60}
          autoComplete="off"
          placeholder="Например, сделать разминку"
          aria-describedby="habit-error"
        />
      </label>
      <p className="hint">Выполнение отмечается отдельно для каждого дня.</p>
      <p id="habit-error" className="error" role="alert">
        {errors.habit?.message}
      </p>
      <div className="mt-4 flex justify-end">
        <button className="primary" disabled={isSubmitting}>
          Добавить привычку
        </button>
      </div>
    </form>
  );
}
function Tarot({ date }: { date: string }) {
  const card = useJournal((s) => s.data.draws[date]?.card);
  const [offers] = useState(() => {
    const deck = CARDS.map((_, i) => i);
    return Array.from(
      { length: 3 },
      () => deck.splice(randomInt(deck.length), 1)[0],
    );
  });
  if (card !== undefined)
    return (
      <>
        <div className="reading">
          <Icon name="cards" size={40} />
          <h3>{CARDS[card][0]}</h3>
          <p>{CARDS[card][1]}</p>
        </div>
        <p className="hint">Ваша карта сохранена для выбранного дня.</p>
      </>
    );
  return (
    <>
      <p className="explain">
        Выберите одну из трёх карт. Для каждого дня сохраняется одна карта.
      </p>
      <div className="card-choices flex justify-center gap-3">
        {offers.map((v, i) => (
          <button
            key={v}
            data-do="pick"
            data-key={i}
            aria-label={"Выбрать карту " + (i + 1)}
            className="grid h-24 w-16 place-items-center rounded-lg border-4 border-double border-gold bg-night text-gold hover:-translate-y-1 motion-reduce:transform-none"
            onClick={() =>
              void changeJournal((s) => {
                (s.draws[date] ??= {}).card ??= v;
              })
            }
          >
            <Icon name="star" size={28} />
          </button>
        ))}
      </div>
    </>
  );
}
const dots = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
function Dice({ date }: { date: string }) {
  const die = useJournal((s) => s.data.draws[date]?.die);
  return (
    <>
      {die && (
        <div className="reading">
          <div
            aria-hidden
            className="die mx-auto grid size-16 grid-cols-3 gap-1 rounded-xl border border-line bg-white p-3"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <i
                key={i}
                className={
                  dots[die].includes(i) ? "on rounded-full bg-accent" : ""
                }
              />
            ))}
          </div>
          <h3>Выпало {die}</h3>
        </div>
      )}
      <p className="explain">
        Бросайте сколько угодно. Для выбранного дня сохраняется последний
        результат.
      </p>
      <button
        className="primary"
        data-do="roll"
        onClick={() =>
          void changeJournal((s) => {
            (s.draws[date] ??= {}).die = randomInt(6) + 1;
          })
        }
      >
        {die ? "Бросить ещё раз" : "Бросить кубик"}
      </button>
    </>
  );
}
const titles = {
  profile: "Мой профиль",
  birth: "Мой профиль",
  habit: "Новая привычка",
  tarot: "Карта Таро",
  dice: "Кубик",
  horoscope: "Гороскоп",
  reset: "Сбросить оценки?",
};
export function Dialogs({
  kind,
  date,
  open,
  close,
  notify,
}: {
  kind: ModalName;
  date: string;
  open: OpenModal;
  close: () => void;
  notify: (m: string) => void;
}) {
  const birth = useJournal((s) => s.data.profile.birth),
    sign = birth && !birthdayError(birth) ? zodiac(birth) : null;
  return (
    <Dialog title={titles[kind]} close={close}>
      {(kind === "profile" || kind === "birth") && (
        <ProfileForm
          required={kind === "birth"}
          onSave={() => {
            if (kind === "birth") open("horoscope");
            else close();
            notify("Профиль сохранён. Подборка пересчитана.");
          }}
        />
      )}
      {kind === "habit" && (
        <HabitForm
          saved={() => {
            close();
            notify("Привычка добавлена");
          }}
        />
      )}
      {["horoscope", "dice", "tarot"].includes(kind) && (
        <p className="hint">Развлекательный формат · {prettyDay(date)}</p>
      )}
      {kind === "horoscope" &&
        (sign ? (
          <div className="reading">
            <Icon name="stars" size={35} />
            <h3>{sign}</h3>
            <p>{stablePick(date + sign, HOROSCOPES)}</p>
          </div>
        ) : (
          <>
            <p className="explain">
              Укажите дату рождения в профиле, чтобы открыть гороскоп своего
              знака.
            </p>
            <button
              className="primary"
              data-do="birth-for-horoscope"
              onClick={() => open("birth")}
            >
              Заполнить профиль
            </button>
          </>
        ))}
      {kind === "tarot" && <Tarot key={date} date={date} />}
      {kind === "dice" && <Dice date={date} />}
      {kind === "reset" && (
        <>
          <p className="explain">
            Все сохранённые оценки статей будут удалены. Подборка пересчитается
            по интересам профиля.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button className="soft-btn" data-do="close" onClick={close}>
              Отмена
            </button>
            <button
              className="primary"
              data-do="confirm-reset"
              onClick={async () => {
                await changeJournal((s) => {
                  s.votes = {};
                });
                close();
                notify("Оценки сброшены. Веса пересчитаны.");
              }}
            >
              Сбросить оценки
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
