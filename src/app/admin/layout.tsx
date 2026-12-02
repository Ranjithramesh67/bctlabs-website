import type { Metadata } from "next";
import { connection } from "next/server";

import { AdminChrome } from "@/components/admin/admin-chrome";
import { type NavEntry } from "@/components/admin/admin-sidebar";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/admin/permissions";
import { readFlash } from "@/lib/admin/flash";
import { getAppLogo, getAppName } from "@/lib/admin/settings";
import { t } from "@/lib/i18n";
import { userAvatarUrl } from "@/lib/api-users";

export const instant = false;

export const metadata: Metadata = {
  title: "BCT Labs",
};

function AdminStyles() {
  return (
    <>
      <link
        rel="stylesheet"
        href="/assets/css/bootstrap.min.css"
        precedence="high"
      />
      <link rel="stylesheet" href="/assets/css/sweetalert.css" />
      <link
        rel="stylesheet"
        href="/assets/css/@fortawesome/fontawesome-free/css/all.css"
      />
      <link rel="stylesheet" href="/assets/css/iziToast.min.css" />
      <link rel="stylesheet" href="/assets/css/select2.min.css" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css?family=Poppins:300,400,500,600,700"
      />
      <link rel="stylesheet" href="/assets/web/css/style.css" precedence="high" />
      <link rel="stylesheet" href="/assets/web/css/components.css" />
      {/*
        Laravel loaded these per page via `@yield('page_css')`. The port never
        did, so the card grids that rely on them (customers, countries, slider/
        dashboard image, activity logs) rendered their images at full
        resolution. They only contain namespaced selectors, so loading them in
        the shell is safe.
      */}
      <link rel="stylesheet" href="/assets/css/customers/customers.css" precedence="high" />
      <link rel="stylesheet" href="/assets/css/countries/country.css" />
      <link rel="stylesheet" href="/assets/css/activity_logs/activity_log.css" />
      <link rel="stylesheet" href="/assets/css/daterangepicker.css" />
      <link rel="stylesheet" href="/assets/css/int-tel/css/intlTelInput.css" />
      <link rel="stylesheet" href="/assets/css/custom.css" />
      <link rel="stylesheet" href="/assets/css/admin-responsive.css" />
      <link rel="stylesheet" href="/assets/css/admin-ui.css?v=20261202b" />
    </>
  );
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The footer renders the current year and settings come from the DB, so the
  // shell must be rendered per-request rather than prerendered.
  await connection();
  const user = await getCurrentUser();
  const [appName, appLogo, canManageStaff] = await Promise.all([
    getAppName(),
    getAppLogo(),
    can(user, "manage_staff_member"),
  ]);
  const canManageSettings = await can(user, "manage_settings");
  // Prefer a locally hosted logo; stale external URLs (the demo seed points at
  // a dead host) render a broken image before the client fallback kicks in.
  const adminLogo =
    appLogo && appLogo.startsWith("/")
      ? appLogo
      : "/assets/frontend/images/favicon.png";
  const [imageUrl, flash] = await Promise.all([
    userAvatarUrl(user),
    readFlash(),
  ]);

  const entries: NavEntry[] = [];

  if (canManageStaff) {
    entries.push({
      label: "Dashboard",
      href: "/admin/dashboard",
      icon: "fas fa-lg fa-th-large",
      section: "Workspace",
    });
    entries.push({
      label: "Blog",
      icon: "fas fa-feather-alt fa-lg",
      section: "Content",
      match: ["/admin/get_blogcategory", "/admin/event/index"],
      items: [
        {
          label: "Blog Categories",
          href: "/admin/get_blogcategory",
          icon: "fas fa-tags",
        },
        {
          label: "Blog Posts",
          href: "/admin/event/index?pages=blog",
          icon: "fas fa-feather-alt",
          match: "/admin/event/index",
          pages: "blog",
        },
      ],
    });
    entries.push({
      label: "Events",
      href: "/admin/event/index?pages=event",
      icon: "fas fa-calendar-alt fa-lg",
      match: "/admin/event/index",
      pages: "event",
    });
    entries.push({
      label: "News",
      href: "/admin/event/index?pages=news",
      icon: "fas fa-newspaper fa-lg",
      match: "/admin/event/index",
      pages: "news",
    });
    entries.push({
      label: "Achievements",
      href: "/admin/event/index?pages=achievements",
      icon: "fas fa-trophy fa-lg",
      match: "/admin/event/index",
      pages: "achievements",
    });
    entries.push({
      label: "Products",
      icon: "fas fa-boxes fa-lg",
      match: ["/admin/get_category", "/admin/event/index"],
      items: [
        {
          label: "Categories",
          href: "/admin/get_category",
          icon: "fas fa-layer-group",
        },
        {
          label: "Products",
          href: "/admin/event/index?pages=products",
          icon: "fas fa-box",
          match: "/admin/event/index",
          pages: "products",
        },
      ],
    });
    entries.push({
      label: "Career",
      href: "/admin/admin/careers",
      icon: "fas fa-briefcase fa-lg",
      section: "Engagement",
    });
    entries.push({
      label: "Consultations",
      href: "/admin/admin/consult",
      icon: "fas fa-comments fa-lg",
    });
    entries.push({
      label: "Members",
      href: "/admin/members",
      icon: "fas fa-users fa-lg",
      section: "People",
    });
    entries.push({
      label: "Support",
      icon: "fas fa-headset fa-lg",
      section: "Support",
      match: ["/admin/get_support", "/admin/support_chat"],
      items: [
        {
          label: "Tickets",
          href: "/admin/get_support",
          icon: "fas fa-ticket-alt",
        },
        {
          label: "Live Chat",
          href: "/admin/chat",
          icon: "fas fa-comment-dots",
        },
      ],
    });
  }

  if (canManageSettings) {
    entries.push({
      label: t("settings"),
      href: "/admin/settings?group=general",
      icon: "fas fa-cogs fa-lg",
      match: "/admin/settings",
      section: "System",
    });
    entries.push({
      label: "Languages",
      href: "/admin/language",
      icon: "fas fa-language fa-lg",
    });
    entries.push({
      label: "Translations",
      href: "/admin/translation-manager",
      icon: "fas fa-globe fa-lg",
    });
    entries.push({
      label: "Countries",
      href: "/admin/countries",
      icon: "fas fa-flag fa-lg",
    });
    entries.push({
      label: "Activity Logs",
      href: "/admin/activity-logs",
      icon: "fas fa-history fa-lg",
    });
  }

  return (
    <div id="app">
      <AdminStyles />
      <AdminChrome
        appName={appName}
        appLogo={adminLogo}
        entries={entries}
        hasDashboardHeader={canManageStaff}
        firstName={user.firstName ?? user.fullName}
        fullName={user.fullName}
        imageUrl={imageUrl}
        flash={flash}
      >
        {children}
        <footer className="main-footer">
          <div className="row mx-0 productFooter">
            <div className="col-md-12">
              {`All rights reserved © ${new Date().getFullYear()} `}
              <a href="/">{appName}</a>
              <span className="float-right version_name">v1.0.0</span>
            </div>
          </div>
        </footer>
      </AdminChrome>
    </div>
  );
}
