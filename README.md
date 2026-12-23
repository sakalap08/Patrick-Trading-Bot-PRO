# Patrick Trading Bot PRO — Deriv OAuth connection

This is a real OAuth-connected starter, not a trade simulator. It connects to Deriv using the registered OAuth app ID and requests `trade account_manage` scopes. It reads the authorised options-account list and displays account information returned by Deriv.

## Registered app settings
- App ID: `35jCtEuMpk2A6zSfuny8l`
- OAuth redirect URL currently configured in this project: `https://wonderful-bombolone-8cd17b.netlify.app/`
- The redirect URL registered in Deriv must match exactly. If your registered URL has no trailing slash, the browser origin/path normally resolves to `/`; verify the exact URL in Deriv and adjust `REDIRECT_URI` if needed.

## Deploying
This project includes a Netlify Function. A simple static Netlify Drop upload is not sufficient to deploy serverless functions. Deploy it through a Git-connected Netlify site or Netlify CLI. On Android, the GitHub website can be used to create a repository and upload the project files, then connect that repository in Netlify.

## Netlify environment variable
If the Deriv OAuth client requires a client secret during token exchange, add `DERIV_CLIENT_SECRET` under Netlify site environment variables. Do not put the secret in `index.html`, public files, screenshots, or chat messages.

## Important
- The access token is held in JavaScript memory only and is not saved to localStorage.
- This starter does not place trades. Trade execution, position monitoring, and risk controls must be implemented and tested separately before live use.
- Start with a demo account.
