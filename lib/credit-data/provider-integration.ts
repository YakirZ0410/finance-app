import {
  getCreditCallbackRoute,
  getCreditConnectRoute,
} from "@/lib/credit-data/connection-flow";

export type CreditProviderIntegrationConfig = {
  providerId: string;
  providerLabel: string;
  mode: "external_redirect" | "manual_bridge";
  externalConnectUrl: string | null;
  callbackUrl: string;
  missingConfiguration: string[];
};

function getAppBaseUrl(requestUrl?: string) {
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL;

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, "");
  }

  if (requestUrl) {
    const url = new URL(requestUrl);
    return url.origin;
  }

  return "";
}

export function getCreditProviderIntegrationConfig(params: {
  providerId: string;
  providerLabel: string;
  connectionId: string;
  requestUrl?: string;
}) {
  const appBaseUrl = getAppBaseUrl(params.requestUrl);
  const callbackPath = getCreditCallbackRoute({
    connectionId: params.connectionId,
    state: "__STATE__",
    result: "success",
  });
  const callbackUrl = appBaseUrl
    ? `${appBaseUrl}${callbackPath}`
    : callbackPath;

  const commonMissingConfig = appBaseUrl ? [] : ["NEXT_PUBLIC_APP_URL"];

  if (params.providerId === "isracard") {
    const externalConnectUrl = process.env.CREDIT_ISRACARD_CONNECT_URL || null;

    return {
      providerId: params.providerId,
      providerLabel: params.providerLabel,
      mode: externalConnectUrl ? "external_redirect" : "manual_bridge",
      externalConnectUrl,
      callbackUrl,
      missingConfiguration: externalConnectUrl
        ? commonMissingConfig
        : [...commonMissingConfig, "CREDIT_ISRACARD_CONNECT_URL"],
    } satisfies CreditProviderIntegrationConfig;
  }

  return {
    providerId: params.providerId,
    providerLabel: params.providerLabel,
    mode: "manual_bridge",
    externalConnectUrl: null,
    callbackUrl,
    missingConfiguration: commonMissingConfig,
  } satisfies CreditProviderIntegrationConfig;
}

export function getCreditResumeRoute(connectionId: string) {
  return getCreditConnectRoute(connectionId);
}
