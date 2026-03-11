// ═══════════════════════════════════════════════════════════════
//  script.js  —  Ask Gemini · GDG Workshop
// ═══════════════════════════════════════════════════════════════
//
//  HOW JAVASCRIPT FITS INTO THE THREE FILES:
//  - index.html  → the STRUCTURE  (what elements exist on the page)
//  - style.css   → the APPEARANCE (how those elements look)
//  - script.js   → the BEHAVIOR   (what happens when users interact)
//
//  The browser runs this file AFTER parsing the full HTML,
//  because <script src="script.js"> is at the bottom of <body>.
//  That means every getElementById() call below is guaranteed
//  to find the element — it already exists in the HTML by the
//  time any of this code runs.
//
// ═══════════════════════════════════════════════════════════════

// ── STEP 1: CONFIGURATION CONSTANTS ───────────────────────────
//
// "const" declares a variable whose value can NEVER be reassigned.
// Use const for values that should stay fixed throughout the program.
// (The opposite is "let", which allows reassignment.)

const FUNCTION_URL = "/api/ask";
// This is the URL our fetch() call will send the user's question to.
// Notice there is NO API key anywhere in this file — that's the whole point.
//
// "/api/ask" is a RELATIVE URL, meaning it automatically uses whatever
// domain the page is being served from. For example:
//   - Locally:   http://localhost:5000/api/ask
//   - Deployed:  https://your-app.web.app/api/ask
//
// When Firebase sees a request to "/api/ask", the "rewrites" rule in
// firebase.json silently forwards it to our Cloud Function running on
// Google's servers. The browser never sees the Gemini URL or the key —
// it only ever knows about "/api/ask".
//
// The API key now lives exclusively in functions/index.js on the server,
// stored in Google's encrypted Secret Manager vault.

// ── STEP 2: RESTORE-BUTTON HELPER ─────────────────────────────
//
// After the AI responds (or errors), we need to reset the button
// back to its original state — icon + "Ask Gemini" text.
// We store that HTML as a const string so we can reuse it in one
// line instead of rewriting the SVG markup every time.

const SEND_ICON_HTML = `
  <svg
    width="16" height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    style="position:relative;z-index:1"
  >
    <line x1="22" y1="2" x2="11" y2="13"/>
    <polygon points="22 2 15 22 11 13 2 9 22 2"/>
  </svg>
  <span style="position:relative;z-index:1">Ask Gemini</span>
`;
// This is the paper-plane SVG icon + "Ask Gemini" label.
// style="position:relative;z-index:1" keeps both elements
// visually above the CSS ::after gloss overlay on the button.

// ── STEP 3: THE MAIN FUNCTION ──────────────────────────────────
//
// Functions are reusable blocks of code. We DEFINE the function
// here, but it only RUNS when called — either by the button's
// onclick="askGemini()" attribute, or by the keyboard shortcut below.
//
// "async" marks this as an asynchronous function.
// Asynchronous means: this function can PAUSE and WAIT for slow
// operations (like a network request) without freezing the browser.
// Without async/await, the browser would lock up while waiting
// for Google's server to respond — the user couldn't even scroll.

async function askGemini() {
  // ── 3A: GRAB HTML ELEMENTS ──────────────────────────────────
  //
  // document.getElementById("someId") searches the entire HTML
  // document and returns the ONE element whose id matches.
  // We store them in const variables so we can use short names
  // instead of calling getElementById() repeatedly.

  const questionEl = document.getElementById("question");
  // The <textarea id="question"> — we'll read what the user typed.

  const btn = document.getElementById("ask-btn");
  // The <button id="ask-btn"> — we'll disable it and change its text.

  const responseArea = document.getElementById("response-area");
  // The <div id="response-area"> — we'll show/hide this box.

  const responseText = document.getElementById("response-text");
  // The <div id="response-text"> inside response-area — we'll put the answer here.

  const errorEl = document.getElementById("error-area");
  // The <div id="error-area"> — we'll show this if something goes wrong.

  // ── 3B: READ AND VALIDATE USER INPUT ───────────────────────
  //
  // .value on a textarea or input gives you the current text as a string.
  // .trim() removes any leading or trailing whitespace (spaces, newlines).
  // For example: "  hello  " becomes "hello" after .trim().

  const userQuestion = questionEl.value.trim();

  // If the string is empty after trimming (user clicked Send with no text):
  if (!userQuestion) {
    // The ! operator means "NOT". !userQuestion is true when the string is
    // empty (""), null, undefined, or 0 — all "falsy" values in JavaScript.
    alert("Please type a question first!");
    // alert() shows a basic popup dialog — simple but gets the point across.
    return;
    // "return" exits the function immediately. Nothing below this line runs.
    // Without "return" here, the code would continue and send an empty question.
  }

  // ── 3C: UPDATE THE UI TO "LOADING" STATE ───────────────────
  //
  // We update the page to let the user know the request is in progress.
  // This prevents confusion ("did I click it? is it working?").

  btn.disabled = true;
  // Setting .disabled = true on a button:
  //   - Prevents it from being clicked again (no double-submitting)
  //   - CSS rule #ask-btn:disabled makes it look dimmed out

  btn.innerHTML = `
    <div class="spinner" style="position:relative;z-index:1"></div>
    <span style="position:relative;z-index:1">Thinking…</span>
  `;
  // .innerHTML replaces everything INSIDE the button element.
  // We swap the send icon for a CSS spinner div + "Thinking…" text.
  // The .spinner class in style.css makes a rotating loading circle.

  errorEl.style.display = "none";
  // .style.display = "none" hides an element — exactly like CSS "display: none".
  // We hide the error box in case there was a previous error shown.

  responseArea.style.display = "none";
  // Also hide the response box so old responses don't show while loading.

  // ── 3D: BUILD THE REQUEST BODY ─────────────────────────────
  //
  // We send a simple object with just the user's question inside.
  // This is intentionally simpler than the old version — we no longer
  // need to format the data the way Gemini specifically expects it.
  // That job now belongs to functions/index.js on the server.
  // Keeping the browser-side request simple makes this file easier
  // to read and means the browser has zero knowledge of Gemini's internals.

  const requestBody = {
    question: userQuestion,
    // "question" is the key our Cloud Function looks for in req.body.
    // The server reads req.body.question and then builds the full
    // Gemini-formatted request from there.
  };
  // At this point, requestBody is a plain JavaScript object.
  // We'll convert it to JSON text in the fetch() call below.

  // ── 3E: SEND THE REQUEST ────────────────────────────────────
  //
  // try...catch...finally is error handling:
  //   try     → attempt to run this code
  //   catch   → if ANY error occurs inside try, run this instead
  //   finally → ALWAYS run this, error or not (cleanup code)
  //
  // Network requests can fail for many reasons:
  //   - No internet connection
  //   - The Cloud Function crashed
  //   - Google's server is down
  //   - Rate limit exceeded
  // try/catch prevents those failures from crashing the whole script.

  try {
    // fetch() is a built-in browser function that sends HTTP requests.
    // HTTP is the protocol (set of rules) browsers use to get/send data.
    // Think of it like placing a phone call to our Cloud Function server.
    //
    // "await" pauses execution HERE until fetch() finishes.
    // While paused, the browser is still responsive (user can scroll, etc.)
    // because async functions pause WITHOUT blocking the browser thread.
    //
    // fetch() takes two arguments:
    //   1. The URL to send to — FUNCTION_URL ("/api/ask")
    //   2. An options object that configures how to send the request

    const response = await fetch(FUNCTION_URL, {
      method: "POST",
      // HTTP method. "POST" means we are SENDING data to the server.
      // (Contrast with "GET", which is for READING data, like loading a webpage.)
      // We use POST because we're sending a question in the request body.

      headers: {
        "Content-Type": "application/json",
        // Headers are metadata attached to the request (not the main data).
        // "Content-Type: application/json" tells the server:
        //   "The data I'm sending is formatted as JSON."
        // Without this, the server might not know how to parse our request body.
      },

      body: JSON.stringify(requestBody),
      // "body" is the actual data we're sending — our question.
      // Servers can only receive TEXT over the internet, not JavaScript objects.
      // JSON.stringify() converts our JS object → a JSON-formatted string.
      // Example output: '{"question":"What is 2+2?"}'
      //
      // Compare this to the old version which sent the full Gemini structure:
      // '{"contents":[{"parts":[{"text":"What is 2+2?"}]}]}'
      // That complexity now lives in functions/index.js where it belongs.
    }); // <-- fetch() returns a Promise that resolves to a Response object

    // ── 3F: PARSE THE RESPONSE ──────────────────────────────
    //
    // At this point, fetch() has completed and "response" holds
    // the server's raw reply. But the body is still a stream of
    // text — we need to parse it as JSON.
    //
    // .json() reads the response body and parses it into a JS object.
    // This is also async (takes a moment), so we await it too.

    const data = await response.json();
    // "data" is now a full JavaScript object containing what our
    // Cloud Function sent back. It will look like one of these:
    //   Success → { answer: "The answer is 4." }
    //   Failure → { error: "Something went wrong." }

    // ── 3G: CHECK FOR SERVER-SIDE ERRORS ────────────────────
    //
    // Even if the network request itself succeeded (no crash),
    // our Cloud Function might have returned an error object
    // if something went wrong on the server (e.g. Gemini rejected the key).
    // We check for that here before trying to read data.answer.

    if (data.error) {
      throw new Error(data.error);
      // "throw" manually creates and triggers an error.
      // This immediately jumps execution to the catch block below,
      // just as if a real runtime error had occurred.
      // new Error("message") creates a proper Error object with a .message property.
    }

    // ── 3H: EXTRACT THE ANSWER TEXT ─────────────────────────
    //
    // Our Cloud Function already dug into the nested Gemini response
    // and extracted just the answer text, then sent us:
    //   { answer: "The response text here." }
    //
    // So unlike the old version, we don't need to drill into:
    //   data.candidates[0].content.parts[0].text
    // We just read data.answer directly. Much cleaner.

    const answer = data.answer;

    // ── 3I: DISPLAY THE ANSWER ──────────────────────────────

    responseText.textContent = answer;
    // .textContent sets the text inside the element.
    // We use textContent (not innerHTML) because:
    //   - textContent treats the string as PLAIN TEXT (safe)
    //   - innerHTML would interpret HTML tags inside the string, which
    //     could be a security risk if the AI ever returned HTML tags

    responseArea.style.display = "flex";
    // Reveal the response box. We use "flex" (not "block") because
    // the CSS for #response-area uses display:flex for its column layout.
    // Setting display:"block" would break that layout.
  } catch (err) {
    // "err" is the Error object automatically passed by JavaScript
    // when something inside try{} fails — including errors we manually
    // threw with "throw new Error(...)" in step 3G above.
    // err.message is a human-readable description of what went wrong.

    errorEl.textContent = "⚠️  " + err.message;
    // String concatenation with + builds: "⚠️  " + "the error description"

    errorEl.style.display = "block";
    // Reveal the red error box so the user can see what happened.
  } finally {
    // This block ALWAYS runs — whether the request succeeded or failed.
    // Perfect for cleanup/reset code that needs to happen no matter what.

    btn.disabled = false;
    // Re-enable the button so the user can try asking another question.

    btn.innerHTML = SEND_ICON_HTML;
    // Restore the button's original icon + label from the const we
    // defined at the top of the file. The spinner disappears.
  } // end try/catch/finally
} // end askGemini()

// ── STEP 4: KEYBOARD SHORTCUT ──────────────────────────────────
//
// addEventListener() listens for events on an element.
// Here we listen for "keydown" — fires every time a key is pressed.
//
// We grab the textarea element and attach the listener directly to it,
// so this shortcut only works when the user is typing in the textarea.

document.getElementById("question").addEventListener("keydown", function (e) {
  // "e" is the Event object — it contains details about the keypress.
  // e.key       → which key was pressed (e.g., "Enter", "a", "Shift")
  // e.ctrlKey   → true if Ctrl is held down at the same time
  // e.metaKey   → true if Cmd (⌘) is held down (Mac users)

  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    // If the user presses Ctrl+Enter (Windows/Linux) OR Cmd+Enter (Mac):
    askGemini();
    // Call our function — exactly as if they clicked the button.
  }
  // If it's just plain Enter, we do nothing — the textarea handles it
  // normally by adding a new line. This is important: without the
  // Ctrl/Cmd check, pressing Enter to make a new line would submit the form.
});
