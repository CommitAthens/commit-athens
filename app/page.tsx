import Link from "next/link";
import { ceremonies } from "@/components/ceremony";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
      <h1 className="font-serif text-5xl sm:text-7xl">Polychronis</h1>
      <p className="mt-4 text-lg text-stone-600">Plan your baptism, wedding or send-off.</p>
      <nav aria-label="Ceremonies" className="mt-10 grid gap-4 sm:grid-cols-3">
        {Object.entries(ceremonies).map(([route, { name, description, color }]) => (
          <Link
            key={route}
            href={`/${route}`}
            aria-label={name}
            className={`flex min-h-32 flex-col justify-end rounded-3xl px-6 py-5 hover:underline sm:min-h-48 ${color}`}
          >
            <span className="font-serif text-3xl">{name}</span>
            <span className="mt-1 text-sm">{description}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
