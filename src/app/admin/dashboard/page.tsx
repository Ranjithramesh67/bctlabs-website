import type { Metadata } from "next";
import { connection } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/admin/permissions";
import { getAppName } from "@/lib/admin/settings";
import { prisma } from "@/lib/prisma";

export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard",
};

function formatDate(value: Date | null | undefined): string {
  if (!value) return "No date";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

type Kpi = {
  label: string;
  value: number;
  icon: string;
  accent?: boolean;
  href: string;
  hint: string;
};

export default async function AdminDashboardPage() {
  await connection();
  const user = await getCurrentUser();

  const [
    memberCount,
    blogCount,
    eventCount,
    productCount,
    ticketCount,
    openTicketCount,
    applicationCount,
    consultationCount,
    recentBlogs,
    recentEvents,
    recentApplications,
    recentConsultations,
  ] = await Promise.all([
    prisma.users.count({ where: { is_admin: false } }),
    prisma.blogs.count({ where: { is_deleted: 0 } }),
    prisma.events.count({ where: { is_deleted: 0 } }),
    prisma.products.count({ where: { is_delete: false } }),
    prisma.support_tickets.count(),
    prisma.support_tickets.count({ where: { status: "open" } }),
    prisma.career_applications.count(),
    prisma.consultations.count(),
    prisma.blogs.findMany({
      where: { is_deleted: 0 },
      orderBy: { created_at: "desc" },
      take: 4,
      select: { id: true, title: true, created_at: true },
    }),
    prisma.events.findMany({
      where: { is_deleted: 0 },
      orderBy: { created_at: "desc" },
      take: 4,
      select: { id: true, title: true, type: true, created_at: true },
    }),
    prisma.career_applications.findMany({
      orderBy: { created_at: "desc" },
      take: 4,
      select: { id: true, name: true, qualification: true, created_at: true },
    }),
    prisma.consultations.findMany({
      orderBy: { created_at: "desc" },
      take: 4,
      select: { id: true, name: true, school: true, created_at: true },
    }),
  ]);

  const [canManageSettings, appName] = await Promise.all([
    can(user, "manage_settings"),
    getAppName(),
  ]);

  const kpis: Kpi[] = [
    {
      label: "Members",
      value: memberCount,
      icon: "fas fa-users",
      href: "/admin/members",
      hint: "Registered accounts",
    },
    {
      label: "Blog posts",
      value: blogCount,
      icon: "fas fa-feather-alt",
      href: "/admin/event/index?pages=blog",
      hint: "Published articles",
    },
    {
      label: "Events",
      value: eventCount,
      icon: "fas fa-calendar-alt",
      accent: true,
      href: "/admin/event/index?pages=event",
      hint: "Upcoming and past",
    },
    {
      label: "Support tickets",
      value: ticketCount,
      icon: "fas fa-headset",
      accent: true,
      href: "/admin/get_support",
      hint: `${openTicketCount} open`,
    },
  ];

  const quickActions = [
    {
      label: "New blog post",
      icon: "fas fa-plus",
      href: "/admin/event/index?pages=blog",
    },
    {
      label: "Add event",
      icon: "fas fa-calendar-plus",
      href: "/admin/event/index?pages=event",
    },
    {
      label: "View members",
      icon: "fas fa-user-friends",
      href: "/admin/members",
    },
    {
      label: "Product catalog",
      icon: "fas fa-boxes",
      href: "/admin/event/index?pages=products",
    },
    {
      label: "Open tickets",
      icon: "fas fa-ticket-alt",
      href: "/admin/get_support",
    },
    {
      label: "Consultations",
      icon: "fas fa-comments",
      href: "/admin/admin/consult",
    },
  ];

  const recentContent = [
    ...recentBlogs.map((row) => ({
      id: `blog-${row.id}`,
      title: row.title ?? "Untitled post",
      meta: "Blog post",
      date: row.created_at,
      icon: "fas fa-feather-alt",
      accent: false,
    })),
    ...recentEvents.map((row) => ({
      id: `event-${row.id}`,
      title: row.title,
      meta: row.type
        ? row.type.charAt(0).toUpperCase() + row.type.slice(1)
        : "Event",
      date: row.created_at,
      icon: "fas fa-calendar-alt",
      accent: true,
    })),
  ]
    .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
    .slice(0, 6);

  const recentRequests = [
    ...recentApplications.map((row) => ({
      id: `career-${row.id}`,
      title: row.name,
      meta: row.qualification ?? "Career application",
      date: row.created_at,
      icon: "fas fa-briefcase",
      accent: false,
    })),
    ...recentConsultations.map((row) => ({
      id: `consult-${row.id}`,
      title: row.name,
      meta: row.school || "Consultation request",
      date: row.created_at,
      icon: "fas fa-comments",
      accent: true,
    })),
  ]
    .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
    .slice(0, 6);

  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <section className="section a-page">
      <div className="a-page-head">
        <div>
          <span className="a-stat-label">Overview</span>
          <h1>Welcome back, {user.firstName ?? user.fullName}</h1>
          <p>{today}</p>
        </div>
        <div className="a-actions">
          <a
            className="btn btn-light"
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            <i className="fas fa-external-link-alt mr-2"></i>
            View site
          </a>
          {canManageSettings ? (
            <a className="btn btn-primary" href="/admin/settings?group=general">
              <i className="fas fa-cog mr-2"></i>
              Settings
            </a>
          ) : null}
        </div>
      </div>

      <div className="a-stat-grid">
        {kpis.map((kpi) => (
          <a key={kpi.label} className="a-stat" href={kpi.href}>
            <div className="a-stat-top">
              <span className="a-stat-label">{kpi.label}</span>
              <span className={`a-stat-icon ${kpi.accent ? "accent" : ""}`}>
                <i className={kpi.icon}></i>
              </span>
            </div>
            <span className="a-stat-value">{kpi.value}</span>
            <span className="a-stat-note">{kpi.hint}</span>
          </a>
        ))}
      </div>

      <div className="a-grid-2">
        <div className="a-card">
          <div className="a-card-head">
            <h2>Recent content</h2>
            <a href="/admin/event/index?pages=blog">View all</a>
          </div>
          <div className="a-card-body">
            <ul className="a-list">
              {recentContent.length === 0 ? (
                <li>
                  <p className="a-list-meta mb-0">No content yet.</p>
                </li>
              ) : (
                recentContent.map((item) => (
                  <li key={item.id}>
                    <span className={`a-list-dot ${item.accent ? "accent" : ""}`}>
                      <i className={item.icon}></i>
                    </span>
                    <div className="flex-grow-1">
                      <p className="a-list-title">{item.title}</p>
                      <p className="a-list-meta">{item.meta}</p>
                    </div>
                    <span className="a-list-meta">{formatDate(item.date)}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        <div className="a-card">
          <div className="a-card-head">
            <h2>Latest requests</h2>
            <a href="/admin/admin/consult">View all</a>
          </div>
          <div className="a-card-body">
            <ul className="a-list">
              {recentRequests.length === 0 ? (
                <li>
                  <p className="a-list-meta mb-0">No requests yet.</p>
                </li>
              ) : (
                recentRequests.map((item) => (
                  <li key={item.id}>
                    <span className={`a-list-dot ${item.accent ? "accent" : ""}`}>
                      <i className={item.icon}></i>
                    </span>
                    <div className="flex-grow-1">
                      <p className="a-list-title">{item.title}</p>
                      <p className="a-list-meta">{item.meta}</p>
                    </div>
                    <span className="a-list-meta">{formatDate(item.date)}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className="a-card">
        <div className="a-card-head">
          <div>
            <h2>Quick actions</h2>
            <p className="a-list-meta mb-0">
              {productCount} products · {applicationCount} applications ·{" "}
              {consultationCount} consultations
            </p>
          </div>
        </div>
        <div className="a-quick-grid">
          {quickActions.map((action) => (
            <a key={action.label} className="a-quick" href={action.href}>
              <i className={action.icon}></i>
              {action.label}
            </a>
          ))}
        </div>
      </div>

      <p className="a-list-meta mb-0">
        <i className="fas fa-store mr-2"></i>
        {appName} admin workspace
      </p>
    </section>
  );
}
