import { getAppName } from "@/lib/admin/settings";

/**
 * Split-screen shell shared by every auth screen (login, register, password
 * reset). The left panel carries the BCT Labs brand story, the right panel
 * hosts the active form. Replaces the legacy centred Stisla card.
 */
export default async function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const appName = await getAppName();
  const year = new Date().getFullYear();

  return (
    <div id="app" className="auth-modern">
      <link
        rel="stylesheet"
        href="/assets/css/bootstrap.min.css"
        precedence="high"
      />
      <link
        rel="stylesheet"
        href="/assets/css/@fortawesome/fontawesome-free/css/all.css"
      />
      <link rel="stylesheet" href="/assets/web/css/style.css" precedence="high" />
      <link rel="stylesheet" href="/assets/web/css/components.css" />
      <link rel="stylesheet" href="/assets/css/admin-ui.css?v=20261203a" />

      <aside className="auth-modern-brand">
        <div className="auth-brand-lockup">
          <img
            src="/assets/frontend/images/logo/mark.png"
            alt=""
            width={46}
            height={46}
          />
          <div>
            <strong>{appName}</strong>
            <span>Admin console</span>
          </div>
        </div>

        <div className="auth-modern-copy">
          <h1>
            Run your lab,
            <br />
            all from one place.
          </h1>
          <p>
            Manage members, content, events and support requests with a
            workspace built for the {appName} team.
          </p>
          <div className="auth-modern-points">
            <span>
              <i className="fas fa-chart-pie"></i>
              Live overview
            </span>
            <span>
              <i className="fas fa-shield-alt"></i>
              Role-aware access
            </span>
            <span>
              <i className="fas fa-bolt"></i>
              Fast workflows
            </span>
          </div>
        </div>

        <div className="auth-modern-foot">
          &copy; {year} {appName}. All rights reserved.
        </div>
      </aside>

      <main className="auth-modern-panel">
        <div className="auth-modern-card">
          <div className="auth-mobile-brand">
            <img
              src="/assets/frontend/images/logo/mark.png"
              alt=""
              width={40}
              height={40}
            />
            <strong>{appName}</strong>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
