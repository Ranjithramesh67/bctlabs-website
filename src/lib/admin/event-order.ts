import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const BY_ORDER: Prisma.eventsOrderByWithRelationInput[] = [
  { orderby_no: { sort: "asc", nulls: "first" } },
  { id: "asc" },
];

function normaliseSearch(value?: string): string {
  return (value ?? "").trim().toLowerCase();
}

/** Ids of a content type in the order the public site renders them. */
export async function listEventIds(
  type: string,
  search?: string,
): Promise<string[]> {
  const term = normaliseSearch(search);
  const rows = await prisma.events.findMany({
    where: {
      type,
      is_deleted: 0,
      ...(term ? { title: { contains: term } } : {}),
    },
    orderBy: BY_ORDER,
    select: { id: true },
  });
  return rows.map((row) => row.id.toString());
}

/** Persist an explicit 1-based position for every id in the list. */
async function persistOrder(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.events.update({
        where: { id: BigInt(id) },
        data: { orderby_no: index + 1 },
      }),
    ),
  );
}

/**
 * Rewrites only the slots currently occupied by `orderedIds`, keeping the rest
 * of the type in place. Used after a drag so moving rows on one page cannot
 * shuffle the pages around it.
 */
export async function applyDisplayOrder({
  type,
  search,
  orderedIds,
}: {
  type: string;
  search?: string;
  orderedIds: string[];
}): Promise<void> {
  const current = await listEventIds(type, search);
  const valid = new Set(current);
  const subset = orderedIds.filter((id) => valid.has(id));
  if (subset.length === 0) {
    return;
  }

  const subsetSet = new Set(subset);
  const positions = current.reduce<number[]>((acc, id, index) => {
    if (subsetSet.has(id)) {
      acc.push(index);
    }
    return acc;
  }, []);
  if (positions.length !== subset.length) {
    return;
  }

  const next = [...current];
  positions.forEach((position, index) => {
    next[position] = subset[index];
  });
  await persistOrder(next);
}

/** Move a single item to a 1-based position and renumber the type. */
export async function moveEventToPosition({
  type,
  id,
  position,
}: {
  type: string;
  id: string;
  position: number;
}): Promise<void> {
  const current = await listEventIds(type);
  if (!current.includes(id)) {
    return;
  }
  const rest = current.filter((value) => value !== id);
  const target = Math.max(0, Math.min(position - 1, rest.length));
  rest.splice(target, 0, id);
  await persistOrder(rest);
}
