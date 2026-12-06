import type { Ceremony } from "@/types";

export const ceremonies = {
  hatch: { name: "Hatch", description: "Baptism", color: "bg-hatch" },
  match: { name: "Match", description: "Wedding", color: "bg-match" },
  dispatch: { name: "Dispatch", description: "Send-off", color: "bg-dispatch" },
} satisfies Record<Ceremony, { name: string; description: string; color: string }>;

export function CeremonyPage({ ceremony }: { ceremony: Ceremony }) {
  const { name, description, color } = ceremonies[ceremony];

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
      <div className={`rounded-3xl p-8 sm:p-14 ${color}`}>
        <h1 className="font-serif text-5xl">{name}</h1>
        <p className="mt-3 text-lg">{description}</p>
      </div>
    </main>
  );
}
