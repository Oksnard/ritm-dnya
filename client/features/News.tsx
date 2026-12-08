import { useQuery } from "@tanstack/react-query";
import {
  feedSchema,
  TOPICS,
  topicIds,
  type Article,
  type Topic,
} from "../../shared/contracts";
import { useJournal, changeJournal } from "../state/journal";
import {
  PROFILE_BONUS,
  LIMIT,
  weights,
  ranked,
  react as recordVote,
} from "../state/model";
import { Card, Heading, Action, signed, type OpenModal } from "../ui/common";
import { Icon } from "../ui/Icon";
const query = {
  queryKey: ["news"] as const,
  queryFn: async ({ signal }: { signal: AbortSignal }) => {
    const res = await fetch("/api/news", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
    });
    if (!res.ok) throw Error("Не удалось загрузить RSS");
    return feedSchema.parse(await res.json());
  },
  retry: false,
  staleTime: 600_000,
  refetchOnWindowFocus: false,
};
export function TopicTag({ topic }: { topic: Topic }) {
  return <span className={"topic t-" + topic}>{TOPICS[topic]}</span>;
}
export function Interests({ open }: { open: OpenModal }) {
  const interests = useJournal((s) => s.data.profile.interests);
  return (
    <Card>
      <Heading>Мои интересы</Heading>
      <div className="pills my-4 flex flex-wrap gap-2">
        {interests.length ? (
          interests.map((t) => <TopicTag key={t} topic={t} />)
        ) : (
          <p className="text-muted">Выберите темы, чтобы поднять их в ленте.</p>
        )}
      </div>
      <Action command="profile" icon="sliders" onClick={() => open("profile")}>
        Изменить интересы
      </Action>
    </Card>
  );
}
function ArticleRow({
  a,
  position,
  weight,
  value,
  vote,
}: {
  a: Article;
  position: number;
  weight: ReturnType<typeof weights>[Topic];
  value?: 1 | -1;
  vote: (a: Article, v: 1 | -1) => void;
}) {
  return (
    <article className="article">
      <span className="rank" aria-hidden="true">
        {String(position).padStart(2, "0")}
      </span>
      <div className="article-meta">
        <TopicTag topic={a.topic} />
        <span>{a.source}</span>
        <time dateTime={a.date}>
          {new Date(a.date).toLocaleString("ru-RU", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </time>
      </div>
      <h3 className="article-title">
        <a
          className="hover:text-accent hover:underline"
          href={a.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {a.title} <Icon name="external" size={13} />
        </a>
      </h3>
      <div className="article-tools">
        <details className="article-reason">
          <summary>Почему №{position}?</summary>
          <p className="mt-2">
            Интересы {signed(weight.interest)}, оценки {signed(weight.learned)}.
            Итого {signed(weight.score)}. При равном балле выше свежая
            публикация.
          </p>
        </details>
        <div className="flex gap-1">
          {([1, -1] as const).map((v) => (
            <button
              key={v}
              data-do="vote"
              className="icon-btn"
              aria-label={v === 1 ? "Интересно" : "Не интересно"}
              title={v === 1 ? "Интересно" : "Не интересно"}
              aria-pressed={v === value}
              onClick={() => vote(a, v)}
            >
              <span className={v === -1 ? "rotate-180" : ""}>
                <Icon name="like" size={15} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
export function News({
  preview = false,
  open,
  notify,
}: {
  preview?: boolean;
  open: OpenModal;
  notify: (s: string) => void;
}) {
  const { data, isFetching, isError, refetch } = useQuery(query),
    journal = useJournal((s) => s.data);
  const articles = data?.articles ?? [],
    ordered = ranked(articles, journal),
    scores = weights(journal),
    fallback = data?.sources.filter((s) => s.status !== "live") ?? [];
  const refresh = () => {
    void refetch({ cancelRefetch: false });
  };
  async function vote(a: Article, v: 1 | -1) {
    const changes = await changeJournal((s) => {
      const before = weights(s)[a.topic].score,
        oldPos = ranked(articles, s).indexOf(a) + 1;
      recordVote(s, a, v);
      return `${TOPICS[a.topic]} · вес ${signed(before)} → ${signed(weights(s)[a.topic].score)} · место ${oldPos} → ${ranked(articles, s).indexOf(a) + 1}`;
    });
    notify(changes);
  }
  return (
    <Card className={preview ? "news news-preview" : "news"}>
      <Heading
        action={
          preview ? (
            <a className="text-btn" href="#news">
              Вся лента
            </a>
          ) : (
            <Action
              icon="sliders"
              command="profile"
              onClick={() => open("profile")}
            >
              Интересы
            </Action>
          )
        }
      >
        {preview ? "Новости для вас" : "Подборка"}
      </Heading>
      <div className="feed-status" role="status">
        {isFetching ? (
          "Загружаем новости из RSS…"
        ) : isError ? (
          <div className="warning">
            Не удалось связаться с сервером.{" "}
            <button data-do="reload" onClick={refresh}>
              Повторить
            </button>
          </div>
        ) : fallback.length ? (
          <div className="warning">
            {data?.offline ? "Включён режим архива." : "Источник недоступен."}{" "}
            {fallback
              .map(
                (s) =>
                  `${s.name} — ${s.status === "cached" ? "последняя загрузка" : "архив"} от ${new Date(s.asOf).toLocaleDateString("ru-RU")}`,
              )
              .join(". ")}
            .{" "}
            <button data-do="reload" onClick={refresh}>
              Обновить
            </button>
          </div>
        ) : data?.sources.length ? (
          `RSS обновлён в ${new Date(data.sources[0].asOf).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}`
        ) : (
          ""
        )}
      </div>
      <div className={preview ? "articles front-stories" : "articles"}>
        {(preview ? ordered.slice(0, 3) : ordered).map((a, i) => (
          <ArticleRow
            key={a.url}
            a={a}
            position={i + 1}
            weight={scores[a.topic]}
            value={journal.votes[a.url]?.value}
            vote={vote}
          />
        ))}
      </div>
      {!isError && !isFetching && !ordered.length && (
        <p>В источниках пока нет новостей по доступным темам.</p>
      )}
      {!preview && (
        <button className="text-btn mt-3" data-do="reload" onClick={refresh}>
          <Icon name="refresh" size={15} />
          Обновить ленту
        </button>
      )}
    </Card>
  );
}
export function Adaptation({ open }: { open: OpenModal }) {
  const data = useJournal((s) => s.data),
    w = weights(data),
    votes = Object.entries(data.votes).reverse();
  return (
    <div className="page-grid items-start">
      <div className="section-stack">
        <Card>
          <Heading>Веса тем</Heading>
          <p className="explain">
            Выбранный интерес даёт +3. Каждая оценка добавляет +2 или −2 к весу
            темы. Сумма оценок ограничена диапазоном от −6 до +6.
          </p>
          <table className="weights w-full text-center">
            <thead>
              <tr>
                {["Тема", "Интерес", "Оценки", "Итого"].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topicIds.map((t) => (
                <tr key={t}>
                  <th scope="row">{TOPICS[t]}</th>
                  <td>{signed(w[t].interest)}</td>
                  <td>{signed(w[t].learned)}</td>
                  <td>
                    <span className="score-label">{signed(w[t].score)}</span>
                    <span className="score-track" aria-hidden="true">
                      <i
                        data-negative={w[t].score < 0}
                        style={{
                          width:
                            (Math.abs(w[t].score) / (LIMIT + PROFILE_BONUS)) *
                              50 +
                            "%",
                        }}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <Heading
            action={
              <Action
                command="reset"
                icon="refresh"
                disabled={!votes.length}
                onClick={() => open("reset")}
              >
                Сбросить
              </Action>
            }
          >
            Ваши оценки
          </Heading>
          {votes.length ? (
            votes.map(([url, v]) => (
              <div key={url} className="signal mt-3 border-t border-line pt-3">
                <TopicTag topic={v.topic} />
                <p className="my-1">{v.title}</p>
                <small>
                  {v.value === 1 ? "Интересно · +2" : "Не интересно · −2"}
                </small>
              </div>
            ))
          ) : (
            <p className="explain">
              Оцените статью в новостях. Здесь появятся её название, тема и
              вклад в подборку.
            </p>
          )}
        </Card>
      </div>
      <aside className="section-stack">
        <Interests open={open} />
        <Card>
          <Heading>Порядок ленты</Heading>
          <p className="explain">
            Сначала идут темы с большим итоговым баллом. При равном балле выше
            свежая публикация.
          </p>
          <a className="text-btn" href="#news">
            Посмотреть подборку
          </a>
        </Card>
      </aside>
    </div>
  );
}
