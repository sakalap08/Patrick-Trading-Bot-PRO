# Patrick Trading Bot PRO — Options Engine

Deploy this project to Netlify with repository root set to this folder. Publish directory: `public`; Functions directory: `netlify/functions`.

## Included
- Deriv OAuth connection and Demo account lookup.
- Deriv WebSocket quote/proposal/buy/sell flow already present in the app.
- User-editable stake, max open trades, daily loss/profit limits, consecutive-loss stop, Martingale preference, allowed contract types and allowed markets.
- Settings are stored in browser local storage and checked before quotes and purchases.
- Daily P/L and consecutive losses are recorded locally when a contract finishes.

## Important limitations
- This build is manual execution only. It does not generate autonomous entry signals or place trades automatically. The Auto Trading option is intentionally unavailable until automated strategy logic and safety testing are implemented.
- Risk statistics are stored on this browser/device only. Clearing browser storage or changing devices resets local tracking.
- Always test with a Deriv Demo account. Contract availability and minimum stake vary; Deriv's proposal response is authoritative.
- Never publish access tokens, OAuth secrets, or passwords in the repository.
