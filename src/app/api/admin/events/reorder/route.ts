import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { can } from "@/lib/admin/permissions";
import { applyDisplayOrder } from "@/lib/admin/event-order";
import { loadCurrentUser } from "@/lib/auth";

export const instant = false;

type ReorderBody = {
  pages?: unknown;
  search?: unknown;
  orderedIds?: unknown;
};

/** Persist the drag-and-drop order for a content type. */
export async function POST(request: Request) {
  const user = await loadCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  if (!(await can(user, "manage_staff_member"))) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }

  let body: ReorderBody;
  try {
    body = (await request.json()) as ReorderBody;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const pages = typeof body.pages === "string" ? body.pages : null;
  const search = typeof body.search === "string" ? body.search : "";
  const orderedIds = Array.isArray(body.orderedIds)
    ? body.orderedIds.filter((id): id is string => typeof id === "string")
    : null;

  if (pages === null || !orderedIds || orderedIds.length === 0) {
    return NextResponse.json({ ok: false, message: "Invalid request" }, { status: 400 });
  }

  try {
    await applyDisplayOrder({ type: pages, search, orderedIds });
  } catch {
    return NextResponse.json({ ok: false, message: "Unable to save order" }, { status: 500 });
  }

  revalidatePath("/admin/event/index");
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
