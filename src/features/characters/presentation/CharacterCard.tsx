import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Badge, Img } from "@/core/ui/misc";
import { isMature, type CharacterSummary } from "../domain/types";

export function CharacterCard({ character: c }: { character: CharacterSummary }) {
  return (
    <Link
      href={`/characters/${c.id}`}
      className="group relative block aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {c.image ? (
        <Img src={c.image.url} alt={c.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
      ) : (
        <div className="grid h-full w-full place-items-center bg-surface2 text-5xl font-bold text-muted">{c.name.charAt(0).toUpperCase()}</div>
      )}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.88),rgba(0,0,0,0.15)_55%,transparent)]" />
      {isMature(c) && (
        <div className="absolute right-2 top-2">
          <Badge tone="mature">18+</Badge>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 space-y-1.5 p-3 text-white">
        <h3 className="line-clamp-1 font-semibold leading-tight">{c.name}</h3>
        <p className="line-clamp-2 text-xs text-white/75">{c.tagline}</p>
        {c.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {c.tags.slice(0, 3).map((t) => (
              <span key={t.slug} className="rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                {t.label}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 text-[11px] text-white/60">
          <span className="truncate">by {c.creator.name}</span>
          <span className="flex shrink-0 items-center gap-0.5">
            <MessageCircle size={11} /> {c.chat_count}
          </span>
        </div>
      </div>
    </Link>
  );
}
