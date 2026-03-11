const FUNCTION_URL = "/api/ask";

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

async function askGemini() {
  const questionEl = document.getElementById("question");
  const btn = document.getElementById("ask-btn");
  const responseArea = document.getElementById("response-area");
  const responseText = document.getElementById("response-text");
  const errorEl = document.getElementById("error-area");

  const userQuestion = questionEl.value.trim();

  if (!userQuestion) {
    alert("Please type a question first!");
    return;
  }

  btn.disabled = true;
  btn.innerHTML = `
    <div class="spinner" style="position:relative;z-index:1"></div>
    <span style="position:relative;z-index:1">Thinking…</span>
  `;
  errorEl.style.display = "none";
  responseArea.style.display = "none";

  const requestBody = {
    question: userQuestion,
  };

  try {
    const response = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error);
    }

    const answer = data.answer;

    responseText.textContent = answer;
    responseArea.style.display = "flex";
  } catch (err) {
    errorEl.textContent = "⚠️  " + err.message;
    errorEl.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.innerHTML = SEND_ICON_HTML;
  }
}

document.getElementById("question").addEventListener("keydown", function (e) {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    askGemini();
  }
});
