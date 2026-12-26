const CLIENT_ID = "35jCtEuMpk2A6zSfuny8l";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }
  try {
    const { code, code_verifier, redirect_uri } = req.body || {};
    if (!code || !code_verifier || !redirect_uri) {
      return res.status(400).json({ error: "Missing code, code_verifier or redirect_uri" });
    }
    const r = await fetch("https://auth.deriv.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: CLIENT_ID,
        code,
        code_verifier,
        redirect_uri
      })
    });
    const data = await r.json();
    res.setHeader("Cache-Control", "no-store");
    return res.status(r.status).json(data);
  } catch (e) {
    return res.status(500).json({ error: "Token exchange failed: " + e.message });
  }
};
