export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": request.headers.get("origin") || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return new Response(JSON.stringify({error:"Method not allowed"}), {status:405,headers});
  try {
    const body = await request.json();
    const code = body.code;
    const verifier = body.code_verifier;
    const redirectUri = body.redirect_uri;
    if (!code || !verifier || !redirectUri) {
      return new Response(JSON.stringify({error:"Missing OAuth callback data"}), {status:400,headers});
    }
    const expected = new URL(request.url).origin;
    if (new URL(redirectUri).origin !== expected) {
      return new Response(JSON.stringify({error:"Redirect origin mismatch"}), {status:400,headers});
    }
    const form = new URLSearchParams({
      grant_type:"authorization_code",
      client_id:"35jCtEuMpk2A6zSfuny8l",
      code,
      code_verifier:verifier,
      redirect_uri:redirectUri
    });
    // If Deriv requires a client secret for this registered OAuth client,
    // set DERIV_CLIENT_SECRET in Netlify environment variables. Never put it in frontend code.
    if (process.env.DERIV_CLIENT_SECRET) form.set("client_secret", process.env.DERIV_CLIENT_SECRET);
    const tokenResponse = await fetch("https://auth.deriv.com/oauth2/token",{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:form
    });
    const result = await tokenResponse.json();
    if (!tokenResponse.ok) {
      return new Response(JSON.stringify({error:result.error || "Token exchange failed",error_description:result.error_description || result.message || "Deriv rejected the exchange"}),{status:tokenResponse.status,headers});
    }
    return new Response(JSON.stringify(result),{status:200,headers});
  } catch (e) {
    return new Response(JSON.stringify({error:"Server error",error_description:e.message}),{status:500,headers});
  }
};
