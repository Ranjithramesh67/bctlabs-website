"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Enables HTML5 drag-and-drop reordering on a content-list table. Rows must
 * carry `data-event-id` and a `.content-drag-handle`; the new order is posted
 * to the admin reorder endpoint, which also renumbers the remaining pages.
 */
export function ContentReorder({
  tableId,
  pages,
  search,
}: {
  tableId: string;
  pages: string;
  search: string;
}) {
  const router = useRouter();

  useEffect(() => {
    const table = document.getElementById(tableId);
    const tbody = table?.querySelector("tbody");
    if (!tbody) {
      return;
    }

    let dragged: HTMLTableRowElement | null = null;
    let startOrder: string[] = [];

    const rows = () =>
      Array.from(
        tbody.querySelectorAll<HTMLTableRowElement>("tr[data-event-id]"),
      );
    const ids = () =>
      rows()
        .map((row) => row.dataset.eventId ?? "")
        .filter(Boolean);

    const handleDragStart = (event: DragEvent) => {
      const target = event.target as HTMLElement | null;
      const handle = target?.closest(".content-drag-handle");
      const row = handle?.closest<HTMLTableRowElement>("tr[data-event-id]");
      if (!row) {
        event.preventDefault();
        return;
      }
      dragged = row;
      startOrder = ids();
      row.classList.add("is-dragging");
      event.dataTransfer?.setData("text/plain", row.dataset.eventId ?? "");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
      }
    };

    const handleDragOver = (event: DragEvent) => {
      if (!dragged) {
        return;
      }
      event.preventDefault();
      const target = event.target as HTMLElement | null;
      const row = target?.closest<HTMLTableRowElement>("tr[data-event-id]");
      if (!row || row === dragged) {
        return;
      }
      const rect = row.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      if (after) {
        row.after(dragged);
      } else {
        row.before(dragged);
      }
    };

    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
    };

    const handleDragEnd = async () => {
      if (!dragged) {
        return;
      }
      const row = dragged;
      dragged = null;
      row.classList.remove("is-dragging");

      const nextOrder = ids();
      if (nextOrder.join(",") === startOrder.join(",")) {
        return;
      }

      try {
        const response = await fetch("/api/admin/events/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pages, search, orderedIds: nextOrder }),
        });
        if (!response.ok) {
          throw new Error("Reorder request failed");
        }
        router.refresh();
      } catch {
        window.alert("Could not save the new order. Reloading the list.");
        window.location.reload();
      }
    };

    tbody.addEventListener("dragstart", handleDragStart);
    tbody.addEventListener("dragover", handleDragOver);
    tbody.addEventListener("drop", handleDrop);
    tbody.addEventListener("dragend", handleDragEnd);

    return () => {
      tbody.removeEventListener("dragstart", handleDragStart);
      tbody.removeEventListener("dragover", handleDragOver);
      tbody.removeEventListener("drop", handleDrop);
      tbody.removeEventListener("dragend", handleDragEnd);
    };
  }, [tableId, pages, search, router]);

  return null;
}
