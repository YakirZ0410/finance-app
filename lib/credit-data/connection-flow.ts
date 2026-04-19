export function createCreditConnectionState() {
  return crypto.randomUUID();
}

export function getCreditConnectRoute(connectionId: string) {
  return `/api/credit-data/connect?connection_id=${encodeURIComponent(connectionId)}`;
}

export function getCreditCallbackRoute(params: {
  connectionId: string;
  state: string;
  result: "success" | "cancel";
}) {
  const searchParams = new URLSearchParams({
    connection_id: params.connectionId,
    state: params.state,
    result: params.result,
  });

  return `/api/credit-data/callback?${searchParams.toString()}`;
}
