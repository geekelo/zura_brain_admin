import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { clearAdminCode } from "../api";

const links = [
  ["/", "Overview"],
  ["/clients", "Clients"],
  ["/sessions", "Sessions"],
  ["/payments", "Payments"],
  ["/comments", "Comments"],
  ["/notes", "Admin notes"],
  ["/disputes", "Disputes"],
  ["/therapists", "Therapists"]
];

const accounts = [
  ["/accounts/extra", "Extra account"],
  ["/accounts/tech", "Tech account"],
  ["/accounts/main", "Main account"],
  ["/accounts/lunez", "Lunez account"],
  ["/accounts/stake", "Stake account"],
  ["/accounts/sanction", "Sanction account"],
  ["/accounts/client-support", "Client support account"]
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const onAccount = location.pathname.startsWith("/accounts");
  const [accountsOpen, setAccountsOpen] = useState(onAccount);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (onAccount) setAccountsOpen(true);
  }, [onAccount]);

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  function signOut() {
    clearAdminCode();
    navigate("/login", { replace: true });
  }

  return (
    <div className="shell">
      <aside className={navOpen ? "open" : ""}>
        <div className="brand">
          <span className="lotus" aria-hidden="true">❀</span>
          <div>
            <strong>Zura Brain</strong>
            <span className="brand-sub">Admin</span>
          </div>
        </div>
        <button
          type="button"
          className="menu-toggle"
          aria-expanded={navOpen}
          aria-controls="admin-nav"
          onClick={() => setNavOpen((open) => !open)}
        >
          <span className="menu-bars" aria-hidden="true" />
          <span className="sr-only">{navOpen ? "Close menu" : "Open menu"}</span>
        </button>
        <div id="admin-nav" className="nav-panel">
          <nav>
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/"} onClick={() => setNavOpen(false)}>
                {label}
              </NavLink>
            ))}
            <div className={`menu${accountsOpen ? " open" : ""}`}>
              <button
                type="button"
                className={onAccount ? "active" : ""}
                aria-expanded={accountsOpen}
                onClick={() => setAccountsOpen((open) => !open)}
              >
                Accounts
                <span className="caret">{accountsOpen ? "▾" : "▸"}</span>
              </button>
              {accountsOpen ? (
                <div className="submenu">
                  {accounts.map(([to, label]) => (
                    <NavLink key={to} to={to} onClick={() => setNavOpen(false)}>
                      {label}
                    </NavLink>
                  ))}
                </div>
              ) : null}
            </div>
          </nav>
          <button className="ghost" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
