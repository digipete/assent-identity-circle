import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  ClientOnly,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportError } from "../lib/error-reporting";

function NotFoundComponent() {
  return (
    <main className="govuk-main-wrapper" id="main-content">
      <h1 className="govuk-heading-l">Page not found</h1>
      <p className="govuk-body">If you typed the web address, check it is correct.</p>
      <p className="govuk-body">
        <Link to="/" className="govuk-link">
          Go to the start page
        </Link>
      </p>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <main className="govuk-main-wrapper" id="main-content">
      <h1 className="govuk-heading-l">Sorry, there is a problem with the service</h1>
      <p className="govuk-body">Try again, or go back to the start page.</p>
      <div className="govuk-button-group">
        <button
          className="govuk-button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <a href={import.meta.env.BASE_URL} className="govuk-link">
          Go to the start page
        </a>
      </div>
    </main>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0b0c0c" },
      { name: "robots", content: "noindex" },
    ],
    links: [
      { rel: "stylesheet", href: `${import.meta.env.BASE_URL}govuk/govuk-frontend.min.css` },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: `${import.meta.env.BASE_URL}favicon.svg`, type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="govuk-template">
      <head>
        <HeadContent />
      </head>
      <body className="govuk-template__body govuk-frontend-supported">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isInvitee = pathname.startsWith("/invite/");
  const isOneLogin = /^\/invite\/[^/]+\/one-login\/?$/.test(pathname);
  const isOperational = pathname.startsWith("/operational");
  const isResearch = pathname.startsWith("/research");
  const isEntry = pathname === "/";

  return (
    <QueryClientProvider client={queryClient}>
      <a href="#main-content" className="govuk-skip-link">
        Skip to main content
      </a>
      <header className={`govuk-header${isOneLogin ? " app-onelogin-header" : ""}`} role="banner">
        <div className="govuk-header__container govuk-width-container">
          <div className="govuk-header__logo">
            <span className="govuk-header__link govuk-header__link--homepage app-header-org">
              {isOneLogin ? "GOV.UK" : "HM Land Registry"}
            </span>
          </div>
          {isOneLogin && (
            <div className="govuk-header__content">
              <span className="govuk-header__service-name">GOV.UK One Login</span>
            </div>
          )}
        </div>
      </header>
      {!isOneLogin && (
        <section className="govuk-service-navigation" aria-label="Service information">
          <div className="govuk-width-container">
            <div className="govuk-service-navigation__container">
              <span className="govuk-service-navigation__service-name">
                {isInvitee || isEntry ? (
                  <span className="govuk-service-navigation__text">Check identities for an Assent application</span>
                ) : isOperational ? (
                  <Link to="/operational" className="govuk-service-navigation__link">
                    Assent identity verification
                  </Link>
                ) : (
                  <Link to="/citizen" className="govuk-service-navigation__link">
                    Check identities for an Assent application
                  </Link>
                )}
              </span>
              {isOperational && (
                <nav className="govuk-service-navigation__wrapper" aria-label="Operational navigation">
                  <ul className="govuk-service-navigation__list">
                    <li className="govuk-service-navigation__item">
                      <Link to="/operational" className="govuk-service-navigation__link">
                        Operational home
                      </Link>
                    </li>
                    <li className="govuk-service-navigation__item">
                      <Link to="/operational/find" className="govuk-service-navigation__link">
                        Find a case
                      </Link>
                    </li>
                    <li className="govuk-service-navigation__item">
                      <Link to="/operational/quick-request" className="govuk-service-navigation__link">
                        Quick request
                      </Link>
                    </li>
                    <li className="govuk-service-navigation__item">
                      <Link to="/" className="govuk-service-navigation__link">
                        Switch role
                      </Link>
                    </li>
                  </ul>
                </nav>
              )}
            </div>
          </div>
        </section>
      )}
      <div className="govuk-width-container">
        <div className="govuk-phase-banner">
          <p className="govuk-phase-banner__content">
            <strong className="govuk-tag govuk-phase-banner__content__tag">{isOperational || isOneLogin ? "Prototype" : "Beta"}</strong>
            <span className="govuk-phase-banner__text">
              {isOneLogin
                ? "Simulated GOV.UK One Login journey for user research. No real sign-in, SMS or identity check takes place."
                : isOperational
                  ? "Simulated HM Land Registry operational view for research. This is not real staff authentication. Identity checks are simulated and no real emails are sent."
                  : "This is a research prototype. Identity checks are simulated and no real emails are sent."}
            </span>
          </p>
        </div>
        {isResearch && (
          <p className="govuk-body-s govuk-!-margin-top-2">
            <strong>Prototype research tools</strong> – not part of the citizen journey.
          </p>
        )}
        <ClientOnly fallback={<main className="govuk-main-wrapper" id="main-content"><p className="govuk-body">Loading…</p></main>}>
          <Outlet />
        </ClientOnly>
      </div>
      <footer className="govuk-footer" role="contentinfo">
        <div className="govuk-width-container">
          <div className="govuk-footer__meta">
            <div className="govuk-footer__meta-item govuk-footer__meta-item--grow">
              <h2 className="govuk-visually-hidden">Support links</h2>
              <ul className="govuk-footer__inline-list">
                <li className="govuk-footer__inline-list-item">
                  <Link to="/research" className="govuk-footer__link">
                    Prototype research tools
                  </Link>
                </li>
                {!isInvitee && (
                  <li className="govuk-footer__inline-list-item">
                    <Link to="/" className="govuk-footer__link">
                      Switch entry route
                    </Link>
                  </li>
                )}
                <li className="govuk-footer__inline-list-item">
                  <Link to="/other-ways" className="govuk-footer__link">
                    Other ways to prove your identity
                  </Link>
                </li>
              </ul>
              <span className="govuk-footer__licence-description">
                Research prototype for HM Land Registry. All names, addresses and results are fictional.
              </span>
            </div>
          </div>
        </div>
      </footer>
    </QueryClientProvider>
  );
}
