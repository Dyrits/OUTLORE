/** What a host answers the settings cards that read an account budget and remote access. */
export const creditBudget = {
  accountId: null,
  consumption: {
    earlierTurns: 0,
    estimated: 0,
    reported: 0,
    tokens: { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 },
    turns: 0,
    unpricedTurns: 0,
  },
  harness: "claude",
  label: "This computer",
  lastChange: null,
  limits: { cost: 10, tokens: null },
  nextStart: null,
  period: null,
  planLimits: null,
  remaining: { cost: 10, tokens: null },
  since: 1_000,
  spent: { cost: 0, tokens: 0 },
};

export const remoteAccess = {
  devices: [
    {
      id: "phone",
      isConnected: false,
      isDirect: false,
      kind: "phone",
      lastActiveAt: 1_000,
      name: "Phone",
      pairedAt: 1_000,
    },
  ],
  hostName: "desk",
  isEnabled: true,
  isOwnRelay: false,
  relayOrigin: "https://relay.example",
  status: "Connected",
  webAppUrl: "https://app.example",
};
