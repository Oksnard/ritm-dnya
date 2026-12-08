import { create } from "zustand";
import { journalSchema, type Journal } from "./schema";
import { defaults, STORAGE_KEY } from "./model";

function read(): Journal {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === null ? defaults() : journalSchema.parse(JSON.parse(raw));
}
const readWarning =
  "Не удалось прочитать локальные данные. Открыта временная сессия.";
function restore() {
  try {
    return { data: read(), warning: "" };
  } catch {
    return { data: defaults(), warning: readWarning };
  }
}
export const useJournal = create<{ data: Journal; warning: string }>(() =>
  restore(),
);
export function syncJournal(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null)
    useJournal.setState(restore());
}
// Old releases store a plain v1 document. Keep the wire format and serialize
// read/modify/write across tabs that share this origin.
export async function changeJournal<T>(
  operation: (draft: Journal) => T,
): Promise<T> {
  function commit() {
    const current = useJournal.getState();
    let draft: Journal,
      warning = current.warning;
    try {
      draft = warning ? structuredClone(current.data) : read();
    } catch {
      draft = structuredClone(current.data);
      warning = readWarning;
    }
    const result = operation(draft);
    if (!warning) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      } catch {
        warning =
          "Браузер заблокировал сохранение. Изменения действуют до перезагрузки.";
      }
    }
    useJournal.setState({ data: draft, warning });
    return result;
  }
  return navigator.locks
    ? navigator.locks.request(STORAGE_KEY, commit)
    : commit();
}
