import React from "react";
import * as ReactNavigation from "@react-navigation/native";
import { Router } from "expo-router";
import { haptics } from "./haptics";

export type StackRouteEntry = { name?: string };

const UNSAFE_PAYMENT_ROUTE_PATTERN = /checkout|payment|matching|triage/i;

const FallbackNavigationContext = React.createContext<
  { getState?: () => { routes?: StackRouteEntry[] } } | undefined
>(undefined);

function getNavigationContext(): React.Context<
  { getState?: () => { routes?: StackRouteEntry[] } } | undefined
> {
  const ctx = (ReactNavigation as { NavigationContext?: React.Context<any> })
    .NavigationContext;
  return ctx ?? FallbackNavigationContext;
}

export function useOptionalNavigationRoutes(): StackRouteEntry[] | undefined {
  const navigation = React.useContext(getNavigationContext());
  return navigation?.getState?.()?.routes;
}

function hasRouteInSafePrefix(
  routes: StackRouteEntry[] | undefined,
  routePath: string,
): boolean {
  if (!routes?.length) return false;
  const unsafeIndex = routes.findIndex((r) =>
    UNSAFE_PAYMENT_ROUTE_PATTERN.test(String(r.name ?? "")),
  );
  const safePrefix = unsafeIndex >= 0 ? routes.slice(0, unsafeIndex) : routes;
  const normalizedTarget = routePath.replace(/^\//, "");
  return safePrefix.some((r) => {
    const name = String(r.name ?? "").replace(/^\//, "");
    return name === normalizedTarget || name.endsWith(normalizedTarget);
  });
}

type ExtendedRouter = Router & {
  dismissTo?: (href: any) => void;
  dismissAll?: () => void;
};

/**
 * Universal safe back navigation helper for Expo Router.
 * Mencegah pengguna terjebak pada layar jika diakses secara langsung / deep link
 * atau dari halaman katalog (/), dengan otomatis beralih ke fallbackRoute jika tidak ada history stack.
 */
export function safeNavigateBack(router: Router, fallbackRoute: string = "/") {
  haptics.light();
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallbackRoute as any);
  }
}

/**
 * Exits to a safe route while ensuring payment/checkout/matching/triage screens
 * are removed from the stack when present.
 */
export function exitToSafePatientRoute(
  router: ExtendedRouter,
  routes: StackRouteEntry[] | undefined,
  target: string | { pathname: string; params?: Record<string, string | undefined> },
  options?: { clearPaymentStack?: boolean; rootAnchor?: string },
) {
  haptics.light();
  const targetPathname = typeof target === "string" ? target : target.pathname;
  const stackHasUnsafe = Boolean(
    routes?.some((r) => UNSAFE_PAYMENT_ROUTE_PATTERN.test(String(r.name ?? ""))),
  );

  if (typeof router.dismissTo === "function" && hasRouteInSafePrefix(routes, targetPathname)) {
    router.dismissTo(target as any);
    return;
  }

  if (options?.clearPaymentStack || stackHasUnsafe) {
    if (
      options?.rootAnchor &&
      typeof router.dismissTo === "function" &&
      hasRouteInSafePrefix(routes, options.rootAnchor)
    ) {
      router.dismissTo(options.rootAnchor as any);
      router.push(target as any);
      return;
    }
    if (typeof router.dismissAll === "function" && router.canGoBack()) {
      router.dismissAll();
    }
    router.replace(target as any);
    return;
  }

  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(target as any);
}

/**
 * Moves forward to a post-payment destination (ChatRoom, SessionSummary, History)
 * while clearing paid Checkout / Payment / Matching / Triage screens from history.
 */
export function navigateClearingPaymentStack(
  router: ExtendedRouter,
  routes: StackRouteEntry[] | undefined,
  destination: string | { pathname: string; params?: Record<string, string | undefined> },
  anchorRoute: string,
) {
  const destPathname =
    typeof destination === "string" ? destination : destination.pathname;

  if (typeof router.dismissTo === "function" && hasRouteInSafePrefix(routes, destPathname)) {
    router.dismissTo(destination as any);
    return;
  }

  if (typeof router.dismissTo === "function" && hasRouteInSafePrefix(routes, anchorRoute)) {
    router.dismissTo(anchorRoute as any);
    if (destPathname !== anchorRoute) {
      router.push(destination as any);
    }
    return;
  }

  if (typeof router.dismissAll === "function" && router.canGoBack()) {
    router.dismissAll();
  }
  router.replace(destination as any);
}
