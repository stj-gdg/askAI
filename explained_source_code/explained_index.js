// ═══════════════════════════════════════════════════════════════
//  index.js (Cloud Functions) — Ask Gemini · GDG Workshop
// ═══════════════════════════════════════════════════════════════
//
//  This file runs on Google's servers, not in the browser. It is the
//  backend that receives requests from script.js, calls the Gemini API
//  with your secret key, and returns the answer. The browser never
//  receives this file or sees the API key.
//
//  HOW IT FITS TOGETHER:
//  - script.js (browser) sends  POST /api/ask  with  { question: "..." }
//  - firebase.json "rewrites" send that request to this Cloud Function
//  - This file reads the question, calls Gemini, responds with  { answer: "..." }
//
// ═══════════════════════════════════════════════════════════════

// ── IMPORTS ───────────────────────────────────────────────────
//
// require() loads Node.js modules. These are the building blocks
// we need: HTTP triggers, global options, secrets, and the Gemini SDK.

const { onRequest } = require("firebase-functions/v2/https");
// onRequest creates an HTTP endpoint. When someone sends a request
// to this function's URL, the callback we pass below runs.

const { setGlobalOptions } = require("firebase-functions/v2/options");
// setGlobalOptions lets us set limits (e.g. maxInstances) that apply
// to all functions in this file, so we don't repeat ourselves.

const { defineSecret } = require("firebase-functions/params");
// defineSecret lets us reference a secret stored in Google Secret Manager.
// The secret value is never in your code or in Git — it's injected at
// runtime when the function runs. You set it with:
//   firebase functions:secrets:set GEMINI_API_KEY

const { GoogleGenerativeAI } = require("@google/generative-ai");
// The official SDK for calling the Gemini API. We use it to send
// the user's question to Gemini and get back the generated text.

// ── GLOBAL OPTIONS ─────────────────────────────────────────────
//
// maxInstances: 10 means at most 10 copies of this function can run
// at the same time. This helps control cost if traffic spikes; extra
// requests wait or get throttled instead of spinning up unlimited instances.

setGlobalOptions({ maxInstances: 10 });

// ── SECRET: GEMINI API KEY ────────────────────────────────────
//
// defineSecret("GEMINI_API_KEY") creates a reference to a secret named
// GEMINI_API_KEY in Secret Manager. The name must be UPPER_SNAKE_CASE.
// We don't read the value here at load time — we read it inside the
// request handler with GEMINI_API_KEY.value() so it's only available
// when the function actually runs. The function must declare it
// in the onRequest options (secrets: [GEMINI_API_KEY]) so Firebase
// knows to inject it.

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

// ── CORS HEADERS ────────────────────────────────────────────────
//
// Browsers enforce "same-origin" rules. When your front-end (e.g.
// https://your-app.web.app) sends a request to a different origin
// (e.g. the Cloud Function URL), the browser may block the response
// unless the server sends specific CORS headers. Setting these allows
// the browser to accept the response. "Access-Control-Allow-Origin: *"
// means any origin can call this endpoint (fine for a workshop/demo;
// in production you might restrict to your hosting domain).

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// ── THE API ENDPOINT: apiAsk ────────────────────────────────────
//
// exports.apiAsk makes this function available to Firebase as "apiAsk".
// In firebase.json you map  "source": "/api/ask"  to  "function": "apiAsk",
// so when a request hits your Hosting URL at /api/ask, it gets routed here.
//
// onRequest({ secrets: [GEMINI_API_KEY] }, callback) does two things:
//   1. Tells Firebase to inject the GEMINI_API_KEY secret when the
//      function runs (so GEMINI_API_KEY.value() is defined).
//   2. Registers our async callback to handle each HTTP request.
//
// req = request object (method, body, headers, etc.)
// res = response object (we use it to set status, headers, and send JSON)

exports.apiAsk = onRequest({ secrets: [GEMINI_API_KEY] }, async (req, res) => {
  // Send CORS headers on every response so the browser allows the
  // front-end to read the body regardless of origin.
  res.set(CORS_HEADERS);

  // OPTIONS is a "preflight" request the browser sends before POST
  // when CORS is involved. We respond with 204 No Content and no body.
  // If we didn't handle this, some browsers would block the real POST.
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  try {
    // We only accept POST. GET (e.g. opening the URL in a tab) would
    // have no body and isn't what script.js sends. Returning 405 makes
    // it clear the method isn't allowed.
    if (req.method !== "POST") {
      res.status(405).json({ error: "Only POST is allowed" });
      return;
    }

    // req.body is the parsed JSON body (Firebase does this for us when
    // Content-Type is application/json). We expect { question: "..." }.
    // Optional chaining (?.) and || "" avoid errors if body is missing
    // or malformed; .trim() removes leading/trailing whitespace.
    const question = (req.body?.question || "").trim();

    if (!question) {
      res.status(400).json({ error: "Missing question" });
      return;
    }

    // Create a Gemini client with the secret key. .value() returns the
    // actual string stored in Secret Manager for this request.
    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY.value());

    // Pick the model. "gemini-2.5-flash-lite" is a fast, lightweight
    // model. If you get a 404 "model not found", check Google AI docs
    // for the current list (e.g. "gemini-1.5-flash-latest").
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

    // generateContent() sends the user's question to Gemini and returns
    // a result object. result.response.text() is the generated answer
    // as a string. This is async, so we await it.
    const result = await model.generateContent(question);
    const answer = result.response.text();

    // Send the answer back as JSON. script.js expects { answer: "..." }
    // and will display it in #response-text.
    res.json({ answer });
  } catch (err) {
    // If anything throws (e.g. invalid key, Gemini API down, network
    // error), we log it for debugging in Firebase Console and return
    // a 500 with the error message so the user sees something useful
    // in the error area instead of a generic "Failed to fetch".
    console.error(err);
    res.status(500).json({ error: err.message || "Failed to contact Gemini" });
  }
});
