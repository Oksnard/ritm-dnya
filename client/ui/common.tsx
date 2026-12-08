import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { asDate } from "../state/model";
export const prettyDay = (key: string) =>
  asDate(key).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
export const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export type ModalName =
  "profile" | "birth" | "habit" | "horoscope" | "tarot" | "dice" | "reset";
export type OpenModal = (value: ModalName) => void;
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={
        "card rounded-2xl border border-line bg-paper p-5 md:p-6 min-w-0 " +
        className
      }
    >
      {children}
    </section>
  );
}
export function Heading({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-xl font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}
export function Action({
  children,
  icon,
  onClick,
  command,
  disabled,
}: {
  children: ReactNode;
  icon?: IconName;
  onClick: () => void;
  command?: string;
  disabled?: boolean;
}) {
  return (
    <button
      className="soft-btn"
      data-do={command}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}
