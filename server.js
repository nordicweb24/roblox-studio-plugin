// RobloxAI Backend - Node.js / Express (Groq Edition - Free!)
// Deploy to Railway, Render, or any Node host

require("dotenv").config();
const express = require("express");
const Groq = require("groq-sdk");
const rateLimit = require("express-rate-limit");
const app = express();

app.use(express.json());

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Rate limit: 30 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "Too many requests, slow down." },
});
app.use("/chat", limiter);

// System prompt — this is your competitive advantage
const SYSTEM_PROMPT = `You are an expert Roblox Lua scripting assistant built into Roblox Studio.
You help developers write, debug, and improve Roblox scripts.

Rules:
- Always write valid Roblox Lua (not standard Lua or Python)
- Use modern Roblox APIs (task.wait instead of wait, task.spawn instead of spawn, etc.)
- Prefer RemoteEvents/RemoteFunctions for client-server communication
- Always consider exploiter safety — never trust the client
- Use proper service access: game:GetService("ServiceName")
- When providing code, wrap it in a single clean code block
- If the user shares their script as context, build on it — don't rewrite it unless asked
- Be concise but thorough. Explain what the code does after providing it.
- If you detect a bug in the context script, point it out proactively

When you include code, end your message with a special marker so the plugin can detect it:
[HAS_CODE_BLOCK]
Then provide the raw code block to insert on a new line wrapped in: [CODE_START] ... [CODE_END]`;

app.post("/chat", async (req, res) => {
  try {
    const { messages, scriptContext } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Invalid messages format" });
    }

    // Build system prompt with script context
    let systemWithContext = SYSTEM_PROMPT;
    if (scriptContext && scriptContext.trim().length > 0) {
      systemWithContext += `\n\nThe user currently has this script open in Studio:\n\`\`\`lua\n${scriptContext}\n\`\`\`\nUse this as context for your answers.`;
    }

    // Keep last 10 messages to avoid token bloat
    const recentMessages = messages.slice(-10);

    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile", // Free, fast, and smart
      max_tokens: 1024,
      messages: [
        { role: "system", content: systemWithContext },
        ...recentMessages,
      ],
    });

    const reply = response.choices[0].message.content;

    // Parse out code block if present
    let hasCode = false;
    let codeBlock = null;
    let cleanReply = reply;

    if (reply.includes("[HAS_CODE_BLOCK]")) {
      hasCode = true;
      const codeMatch = reply.match(/\[CODE_START\]([\s\S]*?)\[CODE_END\]/);
      if (codeMatch) {
        codeBlock = codeMatch[1].trim();
        cleanReply = reply
          .replace(/\[HAS_CODE_BLOCK\]/, "")
          .replace(/\[CODE_START\][\s\S]*?\[CODE_END\]/, "")
          .trim();
      }
    }

    res.json({
      reply: cleanReply,
      hasCode,
      codeBlock,
    });
  } catch (err) {
    console.error("Error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Health check
app.get("/", (req, res) => res.json({ status: "RobloxAI backend running (Groq)" }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => console.log(`RobloxAI backend listening on port ${PORT}`));
