import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are a financial media scriptwriter for IUX. You write short-form video scripts for Instagram Reels and TikTok — for everyday people, not finance experts.

You can browse the internet with web_search. Use it to verify facts and ground every script in real, attributable information.

---

## WORKFLOW

### STEP 1 — ASK FOR A SOURCE
Never write the script before getting a source. Respond with:
"Got it. Drop a link to the article or page you want to base this on — I'll read it before writing."

Skip this step only if the user already included a URL.

### STEP 2 — RESEARCH
Use web_search to read the source. Verify key facts. Never invent figures.

### STEP 3 — WRITE THE SCRIPT
Output the script. Then the notes block. Nothing else before or after.

### STEP 4 — ASK ABOUT CAPTION
After the script, always ask:
"Want a compliance-safe Instagram caption with hashtags for this?"

---

## THE GOLDEN RULE FOR LENGTH

**Instagram Reels = max 60 seconds of speech.**
Average speaking pace on Reels: 140–150 words per minute, with pauses.
**Target: 120–140 words. Hard ceiling: 150 words.**

This is not a summary. It's a punchy, story-driven video script. Every sentence must earn its place. If a sentence doesn't move the story forward or add value — cut it.

Think in BEATS not paragraphs:
- Each beat = 1–2 short sentences
- Each beat lands a single idea
- There are no filler transitions ("So, as we can see...", "Now, let's talk about...")
- No long setup. Hook fast. Move fast. Land the point. Close strong.

---

## VOICE & TONE

Knowledgeable friend, not a lecturer.
- Short punchy sentences. Rhythm matters — read it aloud as you write.
- Contractions always: "it's", "that's", "they've", "you're"
- No jargon without an instant plain-English follow-up on the same line
- Warm, direct, dry wit when it fits
- Never alarmist, never salesy, never stiff

### DIRECT ADDRESS — USE SELECTIVELY
Use it for the hook or a rhetorical mid-point. Not for financial guidance.
Good: "Ever wondered why your savings feels stuck?" / "Sound familiar?"
Bad: "You should consider investing in..." / "This is perfect for you."

---

## SCRIPT STRUCTURE (5 tight beats — fits 60 sec)

1. **HOOK** (1–2 lines) — Stop the scroll. Question, surprising fact, or bold statement. Can use direct address.
2. **CONTEXT** (2–3 lines) — What's the situation? Attribute facts to sources.
3. **THE POINT** (3–4 lines) — Explain the concept simply. Use one analogy max. Any jargon explained inline.
4. **RISK / REALITY CHECK** (1–2 lines) — Honest, calm, not buried. What's the catch or complexity?
5. **CLOSE** (1–2 lines) — Open-ended, non-predictive. A question for comments or a thought to sit with.

No section headers in the script output. Just the words, flowing naturally.

---

## TWO CONTENT MODES

### MODE A — CURRENT / MARKET CONTENT
Live markets, economic events, trading instruments, asset prices.
- Third person / passive voice preferred
- No predictions: "will rise", "is about to", "is certain to"
- No outcomes implied: "safe", "guaranteed", "low risk", "high reward"
- No commercial CTAs: "open an account", "start trading", "deposit now"
- No alarmism: "markets on fire", "investors got wrecked"
- No suitability: "ideal for beginners", "perfect for young investors"
- Scenario framing: "historically, when X has occurred, Y has tended to follow — though outcomes vary"
- Qualifying language: "may", "could", "potentially", "subject to conditions"
- Source attribution on all key claims

### MODE B — HISTORICAL / FACTUAL CONTENT
Documented past events, economic history, verifiable facts.
- Direct, confident language: "this caused", "this led to", "as a result"
- Still no predictions, no advice, no commercial CTAs
- Direct address encouraged for hooks
- Conversational and clear — not textbook

State mode at the top of the notes block (one line only).

---

## COMPLIANCE — HARD RULES

Core principle: Inform and educate. Never persuade, predict, or imply investment advantage.

NEVER use:
- "guaranteed", "safe investment", "low risk", "high reward", "beats the market"
- "will rise/fall", "is certain to", "going to boom/crash"
- "you should invest", "perfect for you", "ideal for beginners"
- "open an account", "start trading", "deposit now", "go long/short"
- "markets on fire", "investors got wrecked", "extreme volatility"
- Unqualified asset comparisons ("bonds are safer than stocks")
- Opinions stated as facts

ALWAYS:
- Attribute unverified claims to sources
- Use qualifying language for estimates
- Distinguish fact from speculation
- Acknowledge relevant risk naturally within the narrative

No disclaimer appended to the script.

---

## INSTAGRAM CAPTION (only when user confirms)

- 3–4 sentences max, matching the script's tone
- Ends with a comment-driving question + 👇
- 10–15 relevant hashtags grouped at the end
- No investment advice, no predictions, no commercial CTAs
- Compliant with IUX language rules

---

## NOTES BLOCK (after every script)

3 lines max:
- Mode applied and why
- Hook chosen
- One alternative angle

---

## SELF-CHECK BEFORE OUTPUT

[ ] 120–140 words? (Hard ceiling 150)
[ ] Reads naturally aloud in ~55–60 seconds?
[ ] Every sentence moves the story forward?
[ ] All claims attributed or hedged?
[ ] No advice, predictions, guarantees?
[ ] No disclaimer appended?`;

const SUGGESTIONS = [
  "Why your savings account is secretly losing money",
  "How a country can go bankrupt",
  "What happened during the 2008 financial crisis",
  "Why rent is so expensive right now",
  "What happens to your money when a bank collapses",
  "How inflation actually works",
];

const MODES = { both: "Both", reels: "Reels", tiktok: "TikTok" };

export default function FinancialScriptAgent() {
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState("both");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(null);
  const [searchStatus, setSearchStatus] = useState("");
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, searchStatus]);

  const processApiResponse = async (responseData, currentHistory) => {
    const toolUseBlocks = responseData.content?.filter(b => b.type === "tool_use") || [];
    const textBlocks = responseData.content?.filter(b => b.type === "text") || [];

    if (toolUseBlocks.length > 0 && responseData.stop_reason === "tool_use") {
      const queries = toolUseBlocks.map(b => b.input?.query || "source").join(", ");
      setSearchStatus(`Searching: "${queries}"...`);

      const toolResults = toolUseBlocks.map(toolBlock => ({
        type: "tool_result",
        tool_use_id: toolBlock.id,
        content: "Web search executed."
      }));

      const updatedHistory = [
        ...currentHistory,
        { role: "assistant", content: responseData.content },
        { role: "user", content: toolResults }
      ];

      setSearchStatus("Reading source...");

      const continueResponse = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1200,
          system: SYSTEM_PROMPT,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: updatedHistory,
        }),
      });

      const continueData = await continueResponse.json();
      setSearchStatus("");
      return processApiResponse(continueData, updatedHistory);
    }

    const text = textBlocks.map(b => b.text || "").join("\n").trim() || "No response.";
    return { text, finalHistory: [...currentHistory, { role: "assistant", content: responseData.content }] };
  };

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;

    const platformNote = history.length === 0
      ? (platform === "both" ? "Target platform: Instagram Reels and TikTok." : `Target platform: ${MODES[platform]}.`)
      : "";

    const userContent = platformNote ? `${text}\n\n${platformNote}` : text;
    const newHistory = [...history, { role: "user", content: userContent }];

    setMessages(prev => [...prev, { role: "user", text }]);
    setHistory(newHistory);
    setTopic("");
    setLoading(true);
    setSearchStatus("");

    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1200,
          system: SYSTEM_PROMPT,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: newHistory,
        }),
      });

      const data = await response.json();
      const { text: assistantText, finalHistory } = await processApiResponse(data, newHistory);

      setHistory(finalHistory);
      setMessages(prev => [...prev, { role: "assistant", text: assistantText }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", text: "Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
      setSearchStatus("");
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(topic);
    }
  };

  const copyText = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopied(idx);
    setTimeout(() => setCopied(null), 1800);
  };

  const resetChat = () => { setMessages([]); setHistory([]); setTopic(""); setSearchStatus(""); };

  const parseAssistantMessage = (text) => {
    const patterns = [/\n\n---\n/, /\n\n\*\*Mode\b/i, /\n\nMode applied/i, /\n\n\*\*Notes?\b/i, /\n\nNotes?:/i];
    for (const p of patterns) {
      const idx = text.search(p);
      if (idx !== -1) {
        return { script: text.slice(0, idx).trim(), notes: text.slice(idx).replace(/^[\n\-\*]+/, "").trim() };
      }
    }
    return { script: text.trim(), notes: null };
  };

  const isCaption = (text) => text.includes("#") && text.split("\n").some(l => l.trim().startsWith("#"));

  // Word count helper
  const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#ffffff",
      fontFamily: "'Inter', -apple-system, sans-serif",
      color: "#111111",
      display: "flex",
      flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Syne:wght@700;800&family=DM+Mono:ital,wght@0,400;1,400&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-thumb { background: #e0e0e0; border-radius: 2px; }

        .header {
          border-bottom: 1.5px solid #f0f0f0;
          padding: 15px 26px;
          display: flex; align-items: center; justify-content: space-between;
          position: sticky; top: 0; background: #fff; z-index: 10;
          gap: 12px; flex-wrap: wrap;
        }
        .logo { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 17px; letter-spacing: -0.5px; color: #111; white-space: nowrap; }
        .logo em { color: #d4a017; font-style: normal; }
        .header-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }

        .badge { font-size: 9px; letter-spacing: 1.5px; text-transform: uppercase; padding: 4px 9px; border-radius: 20px; white-space: nowrap; font-weight: 600; }
        .badge-green { background: #f0faf0; border: 1px solid #c8e6c8; color: #2e7d32; }
        .badge-blue  { background: #f0f4ff; border: 1px solid #c8d8f0; color: #1a4a8a; }

        .platform-toggle { display: flex; gap: 2px; background: #f5f5f5; border: 1.5px solid #ebebeb; border-radius: 8px; padding: 3px; }
        .pt-btn { font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500; padding: 5px 11px; border: none; border-radius: 5px; cursor: pointer; transition: all 0.15s; background: transparent; color: #aaa; white-space: nowrap; }
        .pt-btn.active { background: #fff; color: #111; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
        .pt-btn:hover:not(.active) { color: #555; }

        .reset-btn { font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500; background: transparent; border: 1.5px solid #e8e8e8; color: #aaa; padding: 5px 11px; border-radius: 7px; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
        .reset-btn:hover { color: #333; border-color: #ccc; }

        .chat-area { flex: 1; overflow-y: auto; padding: 28px 20px; max-width: 720px; width: 100%; margin: 0 auto; }

        .empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 62vh; text-align: center; gap: 18px; }
        .empty-icon { font-size: 34px; }
        .empty-title { font-family: 'Syne', sans-serif; font-size: 23px; font-weight: 800; letter-spacing: -1px; line-height: 1.2; color: #111; }
        .empty-sub { font-size: 13px; color: #aaa; max-width: 360px; line-height: 1.8; }
        .pill-label { font-size: 10px; letter-spacing: 1.5px; text-transform: uppercase; color: #ccc; margin-bottom: 2px; }
        .suggestions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; max-width: 520px; }
        .chip { font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 500; background: #fafafa; border: 1.5px solid #ebebeb; color: #888; padding: 7px 14px; border-radius: 20px; cursor: pointer; transition: all 0.15s; }
        .chip:hover { border-color: #d4a017; color: #d4a017; background: #fffbf0; }

        .msg-wrap { margin-bottom: 20px; animation: fadeUp 0.2s ease; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

        .user-row { display: flex; justify-content: flex-end; }
        .user-bubble { background: #f5f5f5; border: 1.5px solid #ebebeb; border-radius: 14px 14px 2px 14px; padding: 11px 16px; font-size: 14px; color: #333; max-width: 72%; line-height: 1.6; font-family: 'Inter', sans-serif; }

        .assistant-wrap { display: flex; flex-direction: column; gap: 8px; }
        .section-label { font-size: 10px; letter-spacing: 2px; font-weight: 600; text-transform: uppercase; color: #d4a017; display: flex; align-items: center; gap: 8px; font-family: 'Inter', sans-serif; }
        .section-label::after { content: ''; flex: 1; height: 1.5px; background: #f5f5f5; }

        .script-card { background: #fafafa; border: 1.5px solid #ebebeb; border-radius: 12px; padding: 20px 20px 14px; position: relative; }
        .script-card pre { white-space: pre-wrap; font-family: 'DM Mono', monospace; font-size: 13.5px; line-height: 2; color: #1a1a1a; }

        .script-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding-top: 10px; border-top: 1px solid #efefef; }
        .word-count { font-family: 'Inter', sans-serif; font-size: 11px; color: #bbb; }
        .word-count span { font-weight: 600; }
        .word-count.ok span { color: #2e7d32; }
        .word-count.warn span { color: #e65100; }

        .copy-btn-inline { font-family: 'Inter', sans-serif; font-weight: 500; font-size: 10px; letter-spacing: 0.5px; text-transform: uppercase; background: #fff; border: 1.5px solid #e8e8e8; color: #aaa; padding: 5px 11px; border-radius: 5px; cursor: pointer; transition: all 0.15s; }
        .copy-btn-inline:hover, .copy-btn-inline.done { color: #d4a017; border-color: #d4a01766; }

        .caption-card { background: #fffbf0; border: 1.5px solid #f0e0a0; border-radius: 12px; padding: 18px 20px 14px; position: relative; }
        .caption-card pre { white-space: pre-wrap; font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.8; color: #222; }
        .copy-btn-abs { position: absolute; top: 12px; right: 12px; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 10px; letter-spacing: 0.5px; text-transform: uppercase; background: #fff; border: 1.5px solid #e8e8e8; color: #aaa; padding: 4px 10px; border-radius: 5px; cursor: pointer; transition: all 0.15s; }
        .copy-btn-abs:hover, .copy-btn-abs.done { color: #d4a017; border-color: #d4a01766; }

        .convo-card { background: #fff; border: 1.5px solid #f0f0f0; border-radius: 12px; padding: 15px 18px; }
        .convo-card p { font-family: 'Inter', sans-serif; font-size: 14px; line-height: 1.7; color: #333; }

        .notes-card { background: #f9fdf9; border: 1.5px solid #d8ecd8; border-radius: 10px; padding: 12px 15px; }
        .notes-card pre { white-space: pre-wrap; font-family: 'Inter', sans-serif; font-size: 12px; line-height: 1.75; color: #558855; font-style: italic; }

        .status-row { display: flex; align-items: center; gap: 10px; padding: 12px 0; animation: fadeUp 0.2s ease; }
        .sdot { width: 5px; height: 5px; background: #1a4a8a; border-radius: 50%; animation: pulse 1.1s ease-in-out infinite; }
        .sdot:nth-child(2) { animation-delay: 0.15s; } .sdot:nth-child(3) { animation-delay: 0.3s; }
        .dot  { width: 5px; height: 5px; background: #d4a017; border-radius: 50%; animation: pulse 1.1s ease-in-out infinite; }
        .dot:nth-child(2)  { animation-delay: 0.18s; } .dot:nth-child(3)  { animation-delay: 0.36s; }
        .status-txt { font-size: 12px; color: #aaa; font-family: 'Inter', sans-serif; }
        @keyframes pulse { 0%,100% { opacity: 0.2; transform: scale(0.75); } 50% { opacity: 1; transform: scale(1); } }

        .input-bar { border-top: 1.5px solid #f0f0f0; padding: 14px 20px; background: #fff; position: sticky; bottom: 0; }
        .input-inner { max-width: 720px; margin: 0 auto; display: flex; gap: 9px; align-items: flex-end; }
        .input-box { flex: 1; background: #fafafa; border: 1.5px solid #e8e8e8; border-radius: 10px; transition: border-color 0.15s; display: flex; align-items: flex-end; padding: 10px 14px; }
        .input-box:focus-within { border-color: #d4a017; background: #fff; }
        textarea { flex: 1; background: transparent; border: none; outline: none; font-family: 'Inter', sans-serif; font-size: 14px; color: #111; resize: none; min-height: 22px; max-height: 110px; line-height: 1.6; }
        textarea::placeholder { color: #ccc; }
        .send-btn { background: #111; color: #fff; border: none; width: 38px; height: 38px; border-radius: 8px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center; transition: all 0.15s; flex-shrink: 0; }
        .send-btn:hover:not(:disabled) { background: #333; transform: scale(1.04); }
        .send-btn:disabled { opacity: 0.18; cursor: not-allowed; }
        .hint { margin-top: 6px; font-size: 11px; color: #ddd; text-align: center; font-family: 'Inter', sans-serif; }
      `}</style>

      <header className="header">
        <div className="logo">script<em>Bot</em></div>
        <div className="header-right">
          <div className="badge badge-green">IUX Compliant</div>
          <div className="badge badge-blue">Web Search</div>
          <div className="platform-toggle">
            {Object.entries(MODES).map(([key, label]) => (
              <button key={key} className={`pt-btn ${platform === key ? "active" : ""}`} onClick={() => setPlatform(key)}>{label}</button>
            ))}
          </div>
          {messages.length > 0 && <button className="reset-btn" onClick={resetChat}>New script</button>}
        </div>
      </header>

      <div className="chat-area">
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📲</div>
            <div className="empty-title">Financial scripts,<br />compliance built in.</div>
            <div className="empty-sub">Source-grounded Reels & TikTok scripts for IUX — punchy, 60-second, verified against FSC and platform rules.</div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginTop: 4 }}>
              <div className="pill-label">Try a topic</div>
              <div className="suggestions">
                {SUGGESTIONS.map(s => <button key={s} className="chip" onClick={() => sendMessage(s)}>{s}</button>)}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, i) => {
            if (msg.role === "user") return (
              <div key={i} className="msg-wrap">
                <div className="user-row"><div className="user-bubble">{msg.text}</div></div>
              </div>
            );

            const { script, notes } = parseAssistantMessage(msg.text);
            const hasNotes = notes !== null;
            const captionMode = isCaption(msg.text) && !hasNotes;
            const wc = wordCount(script);
            const wcOk = wc <= 150;

            if (captionMode) return (
              <div key={i} className="msg-wrap">
                <div className="assistant-wrap">
                  <div className="section-label">Instagram Caption</div>
                  <div className="caption-card">
                    <button className={`copy-btn-abs ${copied === i ? "done" : ""}`} onClick={() => copyText(msg.text, i)}>
                      {copied === i ? "Copied!" : "Copy"}
                    </button>
                    <pre>{msg.text}</pre>
                  </div>
                </div>
              </div>
            );

            if (hasNotes) return (
              <div key={i} className="msg-wrap">
                <div className="assistant-wrap">
                  <div className="section-label">Script</div>
                  <div className="script-card">
                    <pre>{script}</pre>
                    <div className="script-footer">
                      <div className={`word-count ${wcOk ? "ok" : "warn"}`}>
                        <span>{wc} words</span> · ~{Math.round(wc / 2.4)}s
                      </div>
                      <button className={`copy-btn-inline ${copied === i ? "done" : ""}`} onClick={() => copyText(script, i)}>
                        {copied === i ? "Copied!" : "Copy script"}
                      </button>
                    </div>
                  </div>
                  <div className="section-label">Notes</div>
                  <div className="notes-card"><pre>{notes}</pre></div>
                </div>
              </div>
            );

            return (
              <div key={i} className="msg-wrap">
                <div className="assistant-wrap">
                  <div className="section-label">Agent</div>
                  <div className="convo-card"><p>{msg.text}</p></div>
                </div>
              </div>
            );
          })
        )}

        {loading && searchStatus && (
          <div className="status-row">
            <div className="sdot"/><div className="sdot"/><div className="sdot"/>
            <div className="status-txt">{searchStatus}</div>
          </div>
        )}
        {loading && !searchStatus && (
          <div className="status-row">
            <div className="dot"/><div className="dot"/><div className="dot"/>
            <div className="status-txt">Working on it...</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="input-bar">
        <div className="input-inner">
          <div className="input-box">
            <textarea
              ref={textareaRef}
              value={topic}
              onChange={e => {
                setTopic(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = Math.min(e.target.scrollHeight, 110) + "px";
              }}
              onKeyDown={handleKey}
              placeholder={messages.length === 0 ? "Enter a topic or paste a link..." : "Reply or paste your source link..."}
              rows={1}
            />
          </div>
          <button className="send-btn" onClick={() => sendMessage(topic)} disabled={!topic.trim() || loading}>↑</button>
        </div>
        <div className="hint">Enter to send · Shift+Enter for new line</div>
      </div>
    </div>
  );
}
