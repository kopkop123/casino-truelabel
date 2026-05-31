"use client";

export type View = "coinflip" | "wallet";

type Game = {
  id: View;
  name: string;
  badge: string;
  available: boolean;
  hint?: string;
};

const GAMES: Game[] = [
  { id: "coinflip", name: "Coin Flip", badge: "CF", available: true, hint: "1.96×" },
];

const SOON: { name: string; badge: string }[] = [
  { name: "Dice", badge: "D" },
  { name: "Roulette", badge: "R" },
];

export function GameNav({
  active,
  onSelect,
}: {
  active: View;
  onSelect: (v: View) => void;
}) {
  return (
    <nav className="card flex gap-2 overflow-x-auto p-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:p-3">
      <SectionLabel>Games</SectionLabel>

      {GAMES.map((g) => (
        <NavItem
          key={g.id}
          badge={g.badge}
          label={g.name}
          active={active === g.id}
          onClick={() => onSelect(g.id)}
          trailing={g.hint ? <Tag>{g.hint}</Tag> : undefined}
        />
      ))}

      {SOON.map((g) => (
        <NavItem
          key={g.name}
          badge={g.badge}
          label={g.name}
          disabled
          trailing={<Tag muted>Soon</Tag>}
        />
      ))}

      <div className="mx-1 hidden h-px bg-white/5 lg:my-2 lg:block" />
      <SectionLabel>Account</SectionLabel>

      <NavItem
        badge="₵"
        label="Wallet"
        active={active === "wallet"}
        onClick={() => onSelect("wallet")}
      />
    </nav>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="hidden px-2 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 lg:block">
      {children}
    </p>
  );
}

function NavItem({
  badge,
  label,
  active = false,
  disabled = false,
  onClick,
  trailing,
}: {
  badge: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition lg:w-full ${
        active
          ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/40"
          : disabled
            ? "cursor-not-allowed text-slate-500"
            : "text-slate-300 hover:bg-white/5"
      }`}
    >
      <span
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold ${
          active ? "bg-amber-500/25 text-amber-100" : "bg-white/5 text-slate-300"
        }`}
      >
        {badge}
      </span>
      <span className="flex-1 text-left">{label}</span>
      {trailing}
    </button>
  );
}

function Tag({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
        muted ? "bg-white/5 text-slate-500" : "bg-amber-500/15 text-amber-200"
      }`}
    >
      {children}
    </span>
  );
}
