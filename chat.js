// ChatGPA, the portal's study assistant. Replies arrive through server.js.
const chatHistory = [];

function addBubble(who, text) {
  const bubble = element("p", `bubble ${who}`, text);
  $("chat-log").append(bubble);
  $("chat-log").scrollTop = $("chat-log").scrollHeight;
  return bubble;
}

async function sendToChat(text) {
  addBubble("user", text);
  chatHistory.push({ role: "user", text });
  const bubble = addBubble("assistant", "ChatGPA is thinking...");
  $("chat-send").disabled = true;
  try {
    if (location.protocol === "file:") {
      throw new Error("I am asleep. Run \"node server.js\" and open http://localhost:8000 to wake me up.");
    }
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The server accepts up to 12 messages; an odd count starts on a question.
      body: JSON.stringify({ messages: chatHistory.slice(-11) }),
    });
    if (!response.ok) throw new Error(await response.text());
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let answer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      answer += value;
      bubble.textContent = answer;
      $("chat-log").scrollTop = $("chat-log").scrollHeight;
    }
    chatHistory.push({ role: "assistant", text: answer.slice(0, 2000) });
  } catch (error) {
    chatHistory.pop();
    bubble.classList.add("error");
    bubble.textContent = error instanceof TypeError
      ? "The connection dropped. Is server.js still running?" : error.message;
  }
  $("chat-send").disabled = false;
}

addBubble("assistant", "Hi, I am ChatGPA. I have read none of the course books, but I am very confident. Which class shall we pass?");

$("chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("chat-input").value.trim();
  if (!text || $("chat-send").disabled) return;
  $("chat-input").value = "";
  sendToChat(text);
});
