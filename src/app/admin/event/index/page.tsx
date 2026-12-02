import {
  deleteEvent,
  setEventStatus,
  updateEventOrder,
} from "@/app/admin/event/actions";
import { connection } from "next/server";
import { AccessDenied } from "@/components/admin/access-denied";
import { ContentReorder } from "@/components/admin/content-reorder";
import { ContentThumbnail } from "@/components/admin/content-thumbnail";
import { AdminSection, PaginatorRow } from "@/components/admin/ui";
import { Prisma } from "@/generated/prisma/client";
import { can } from "@/lib/admin/permissions";
import { htmlDecode, numberFormat2, strLimit } from "@/lib/admin/format";
import { contentLabel } from "@/lib/admin/content";
import { getCurrentUser } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";

export const instant = false;

const PER_PAGE = 15;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function imageSrc(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) {
    return null;
  }
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  return raw.startsWith("/") ? raw : `/${raw}`;
}

function plainText(value: string | null | undefined): string {
  return htmlDecode(value ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDateTime(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) {
    return "";
  }
  const day = String(value.getDate()).padStart(2, "0");
  const month = MONTHS[value.getMonth()];
  const year = value.getFullYear();
  const rawHours = value.getHours();
  const hours = String(rawHours % 12 || 12).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  const suffix = rawHours >= 12 ? "PM" : "AM";
  return `${day} ${month} ${year}, ${hours}:${minutes} ${suffix}`;
}

export default async function EventIndexPage({
  searchParams,
}: {
  searchParams: Promise<{
    pages?: string;
    page?: string;
    search?: string;
  }>;
}) {
  // Session- and DB-backed list: render at request time (Cache Components).
  await connection();
  const user = await getCurrentUser();
  if (!(await can(user, "manage_staff_member"))) {
    return <AccessDenied />;
  }

  const { pages: pagesParam, page: pageParam, search } = await searchParams;
  const pages = pagesParam ?? "";
  const page = Math.max(1, Number(pageParam) || 1);
  const term = (search ?? "").trim();

  const where: Prisma.eventsWhereInput = { type: pages, is_deleted: 0 };
  if (term) {
    where.title = { contains: term.toLowerCase() };
  }

  const [events, total] = await Promise.all([
    prisma.events.findMany({
      where,
      orderBy: [
        { orderby_no: { sort: "asc", nulls: "first" } },
        { id: "asc" },
      ],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.events.count({ where }),
  ]);

  const categoryIds = [
    ...new Set(
      events
        .map((event) => event.category_id)
        .filter((value): value is bigint => value !== null)
        .map(Number),
    ),
  ];
  const categoryNames = new Map<number, string>();
  if (categoryIds.length > 0) {
    if (pages === "blog") {
      const rows = await prisma.blog_categories.findMany({
        where: { id: { in: categoryIds.map((id) => BigInt(id)) } },
        select: { id: true, blog_category_name: true },
      });
      rows.forEach((row) =>
        categoryNames.set(Number(row.id), row.blog_category_name),
      );
    } else {
      const rows = await prisma.categories.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true, category_name: true },
      });
      rows.forEach((row) => categoryNames.set(row.id, row.category_name));
    }
  }

  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const title = contentLabel(pages, true);
  const tableId = `content-table-${pages || "all"}`;

  return (
    <AdminSection
      title={title}
      subtitle={total === 1 ? "1 item" : `${total} items`}
    >
      <div className="card">
        <div className="card-body">
          <div className="row mb-3 justify-content-end flex-wrap">
            <div className="col-6">
              <form className="selectgroup float-left" method="get">
                <input type="hidden" name="pages" value={pages} />
                <input
                  type="search"
                  name="search"
                  defaultValue={term}
                  placeholder={t("common.search")}
                  autoComplete="off"
                  className="form-control customer-dashboard-ticket-search"
                />
              </form>
            </div>
            <div className="col-6">
              <div className="float-right">
                <a
                  href={`/admin/event/create?pages=${encodeURIComponent(pages)}`}
                  className="btn btn-primary form-btn"
                >
                  <i className="fas fa-plus"></i>&nbsp;Add New
                </a>
              </div>
            </div>
          </div>
          <div className="content-list">
            <style>{`
              .content-list .hover-effect-users,
              .content-list .hover-effect-users:hover {
                border: 0;
                border-radius: 0;
                box-shadow: none;
                background: transparent;
                transform: none;
                transition: none;
                height: auto;
                padding: 0;
              }
              .content-list .admin-table tbody tr.hover-effect-users td {
                padding: 10px 10px;
              }
              .content-list .content-id {
                color: var(--a-muted);
                font-variant-numeric: tabular-nums;
                white-space: nowrap;
              }
              .content-list .content-id-compact {
                display: block;
                margin-top: 4px;
                font-size: 11px;
                text-align: center;
              }
              .content-list .content-thumb,
              .content-list .content-thumb-empty {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 54px;
                height: 54px;
                border: 1px solid var(--a-border);
                border-radius: 10px;
                background: var(--a-canvas);
                color: var(--a-muted);
                object-fit: cover;
                overflow: hidden;
                flex: 0 0 auto;
              }
              .content-list .content-thumb-empty {
                font-size: 18px;
              }
              .content-list .content-title {
                color: var(--a-text);
                font-weight: 600;
                text-decoration: none;
              }
              .content-list .content-title:hover {
                color: var(--a-primary);
                text-decoration: underline;
              }
              .content-list .content-excerpt {
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
                max-width: 460px;
                margin-top: 2px;
                color: var(--a-muted);
                font-size: 12.5px;
                line-height: 1.45;
              }
              .content-list .content-table--compact .content-title,
              .content-list .content-table--compact .content-excerpt {
                max-width: 230px;
              }
              .content-list .content-pill {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 3px 9px;
                border: 1px solid rgba(46, 158, 91, 0.2);
                border-radius: 999px;
                background: var(--a-success-50);
                color: var(--a-success);
                font-size: 11.5px;
                font-weight: 600;
                white-space: nowrap;
              }
              .content-list .content-pill::before {
                content: "";
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: currentColor;
              }
              .content-list .content-meta {
                display: flex;
                flex-direction: column;
                gap: 2px;
                margin: 0;
                padding: 0;
                list-style: none;
                color: var(--a-muted);
                font-size: 12.5px;
                line-height: 1.45;
                max-width: 190px;
                overflow-wrap: anywhere;
              }
              .content-list .content-meta-label {
                margin-right: 4px;
                color: var(--a-text);
                font-weight: 600;
              }
              .content-list .content-updated {
                color: var(--a-text);
                font-size: 13px;
                white-space: nowrap;
              }
              .content-list .content-updated-created {
                display: block;
                color: var(--a-muted);
                font-size: 11.5px;
              }
              .content-list .content-actions {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                white-space: nowrap;
              }
              .content-list .content-actions form {
                margin: 0;
              }
              .content-list .content-actions .btn {
                display: inline-flex;
                align-items: center;
                gap: 6px;
              }
              .content-list .content-edit {
                border: 1px solid var(--a-primary-100);
                background: var(--a-primary-50);
                color: var(--a-primary);
              }
              .content-list .content-edit:hover {
                background: var(--a-primary-100);
                color: var(--a-primary-700);
              }
              .content-list .content-delete {
                border: 1px solid rgba(214, 69, 69, 0.18);
                background: var(--a-danger-50);
                color: var(--a-danger);
              }
              .content-list .content-delete:hover {
                background: #f9d6d6;
                color: #a51f1f;
              }
            `}</style>
            {!term ? (
              <ContentReorder tableId={tableId} pages={pages} search={term} />
            ) : null}
            <div className="table-responsive">
              <table
                className="table admin-table content-table--compact"
                id={tableId}
              >
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Image</th>
                    <th>Title</th>
                    <th>Details</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event, index) => {
                    const image = imageSrc(event.main_image);
                    const position = (page - 1) * PER_PAGE + index + 1;
                    const excerptSource =
                      plainText(event.content) || plainText(event.main_condent);
                    const excerpt = excerptSource
                      ? strLimit(excerptSource, 160, "...")
                      : "";
                    const updatedDate = event.updated_at ?? event.created_at;
                    const updatedLabel = formatDateTime(updatedDate);
                    const createdLabel = formatDateTime(event.created_at);

                    const details: { label: string; value: string }[] = [];
                    if (event.type === "products") {
                      details.push({
                        label: "Price",
                        value: `₹${numberFormat2(event.price.toString())}`,
                      });
                    }
                    if (event.type === "event") {
                      details.push({
                        label: "Date",
                        value: event.date?.trim() || "—",
                      });
                      details.push({
                        label: "Venue",
                        value: event.venue?.trim() || "—",
                      });
                    }
                    if (event.author_name?.trim()) {
                      details.push({
                        label: "Author",
                        value: event.author_name,
                      });
                    }
                    if (event.category_id !== null) {
                      const categoryId = Number(event.category_id);
                      details.push({
                        label: "Category",
                        value:
                          categoryNames.get(categoryId) ?? `#${categoryId}`,
                      });
                    }

                    return (
                      <tr
                        className="hover-effect-users"
                        key={event.id.toString()}
                        data-event-id={event.id.toString()}
                      >
                        <td className="content-order">
                          <div className="content-order-cell">
                            {!term ? (
                              <>
                                <span
                                  className="content-drag-handle"
                                  draggable="true"
                                  title="Drag to reorder"
                                  aria-label="Drag to reorder"
                                >
                                  <i className="fas fa-grip-vertical"></i>
                                </span>
                                <form
                                  action={updateEventOrder}
                                  className="content-order-form"
                                >
                                  <input
                                    type="hidden"
                                    name="id"
                                    value={event.id.toString()}
                                  />
                                  <input
                                    type="hidden"
                                    name="pages"
                                    value={pages}
                                  />
                                  <input
                                    type="number"
                                    name="position"
                                    min={1}
                                    defaultValue={position}
                                    className="content-order-input"
                                    aria-label={`Display position for ${htmlDecode(event.title)}`}
                                  />
                                  <button
                                    type="submit"
                                    className="content-order-save"
                                    title="Save position"
                                    aria-label="Save position"
                                  >
                                    <i className="fas fa-check"></i>
                                  </button>
                                </form>
                              </>
                            ) : (
                              <span className="content-order-static">
                                {position}
                              </span>
                            )}
                          </div>
                          <span className="content-id content-id-compact">
                            #{event.id.toString()}
                          </span>
                        </td>
                        <td>
                          <ContentThumbnail
                            src={image}
                            alt={htmlDecode(event.title)}
                          />
                        </td>
                        <td>
                          <a
                            href={`/admin/event/${event.id}/edit?pages=${encodeURIComponent(event.type)}`}
                            className="content-title"
                            title={htmlDecode(event.title)}
                          >
                            {htmlDecode(event.title)}
                          </a>
                          {excerpt ? (
                            <div className="content-excerpt">{excerpt}</div>
                          ) : null}
                        </td>
                        <td>
                          {details.length > 0 ? (
                            <ul className="content-meta">
                              {details.map((detail) => (
                                <li key={detail.label}>
                                  <span className="content-meta-label">
                                    {detail.label}
                                  </span>
                                  {detail.value}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="content-meta">—</span>
                          )}
                        </td>
                        <td>
                          <div className="content-status">
                            <span
                              className={`content-pill${event.status ? "" : " is-draft"}`}
                            >
                              {event.status ? "Published" : "Draft"}
                            </span>
                            <form action={setEventStatus}>
                              <input
                                type="hidden"
                                name="id"
                                value={event.id.toString()}
                              />
                              <input
                                type="hidden"
                                name="pages"
                                value={pages}
                              />
                              <input
                                type="hidden"
                                name="status"
                                value={event.status ? "0" : "1"}
                              />
                              <button
                                type="submit"
                                className={
                                  event.status
                                    ? "content-unpublish"
                                    : "content-publish"
                                }
                              >
                                {event.status ? "Unpublish" : "Publish"}
                              </button>
                            </form>
                          </div>
                        </td>
                        <td>
                          <span
                            className="content-updated"
                            title={
                              createdLabel
                                ? `Created ${createdLabel}`
                                : undefined
                            }
                          >
                            {updatedLabel ? (
                              <time
                                dateTime={
                                  updatedDate
                                    ? updatedDate.toISOString()
                                    : undefined
                                }
                              >
                                {updatedLabel}
                              </time>
                            ) : (
                              "—"
                            )}
                          </span>
                        </td>
                        <td>
                          <div className="content-actions">
                            <a
                              href={`/admin/event/${event.id}/edit?pages=${encodeURIComponent(event.type)}`}
                              className="btn btn-sm content-edit"
                              title="Edit"
                              aria-label="Edit"
                            >
                              <i className="fas fa-edit"></i>
                            </a>
                            <form action={deleteEvent}>
                              <input
                                type="hidden"
                                name="id"
                                value={event.id.toString()}
                              />
                              <input
                                type="hidden"
                                name="pages"
                                value={event.type}
                              />
                              <button
                                type="submit"
                                className="btn btn-sm content-delete"
                                title="Delete"
                                aria-label="Delete"
                              >
                                <i className="fas fa-trash"></i>
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        {term
                          ? t("common.no_matching")
                          : t("common.no_data_available_in_table")}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
          <PaginatorRow
            currentPage={page}
            lastPage={lastPage}
            perPage={PER_PAGE}
            total={total}
            basePath="/admin/event/index"
            query={{ pages, search: term }}
          />
        </div>
      </div>
    </AdminSection>
  );
}
