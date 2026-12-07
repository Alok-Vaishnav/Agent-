"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "../services/api.js";
import { useAuth } from "./AuthProvider.js";
import styles from "./Assistant.module.css";

const maxRequestLength = 50_000;
const providerModels = {
  gemini: [
    { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
  ],
  nvidia: [
    { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", label: "Nemotron 3 Nano Omni" },
    { id: "nvidia/nemotron-3.5-super-vl-120b-a12b", label: "Nemotron 3.5 Super VL" },
    { id: "z-ai/glm-5.3-flash", label: "GLM 5.3 Flash" },
  ],
};
const taskOptions = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'bug_detection', label: 'Bug Detection' },
  { id: 'fix_bugs', label: 'Fix Bugs' },
  { id: 'explain_code', label: 'Code Explanation' },
  { id: 'review_code', label: 'Code Review' },
  { id: 'optimize_code', label: 'Code Optimization' },
  { id: 'error_analysis', label: 'Error Analysis' },
  { id: 'programming_question', label: 'Programming Question' },
];

function frontendLog(event, metadata = {}, level = 'info') {
  if (process.env.NODE_ENV === 'production') return;
  const message = `[FRONTEND] ${event}`;
  if (level === 'error') console.error(message, metadata);
  else if (level === 'warn') console.warn(message, metadata);
  else console.info(message, metadata);
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function makeChat() {
  return { id: makeId(), title: "New chat", messages: [], updatedAt: Date.now(), loaded: true };
}

function makeChatTitle(message) {
  const firstLine = message.trim().split("\n")[0];
  if (!firstLine) return "Code review";
  return firstLine.length > 38 ? `${firstLine.slice(0, 38)}…` : firstLine;
}

function hydrateConversationMessages(messages = []) {
  let lastUserMessage;
  return messages.map((message) => {
    const hydrated = { ...message, id: makeId(), createdAt: new Date(message.createdAt).getTime() };
    if (message.role === 'user') lastUserMessage = message;
    else if (lastUserMessage) {
      hydrated.originalCode = lastUserMessage.code;
      hydrated.originalError = lastUserMessage.errorMessage;
      hydrated.requestText = lastUserMessage.text;
      hydrated.language = lastUserMessage.language;
      hydrated.task = lastUserMessage.task;
    }
    return hydrated;
  });
}

function buildConversationRequest(messages, currentRequest) {
  const history = messages.slice(-8).map((message) => {
    if (message.role === "user") {
      return [
        message.text && `User: ${message.text}`,
        message.code && `Code (${message.language || "unspecified language"}):\n${message.code}`,
        message.errorMessage && `Error message:\n${message.errorMessage}`,
      ].filter(Boolean).join("\n");
    }

    const response = message.response;
    return response
      ? [`Assistant: ${response.summary}`, response.correctedCode && `Corrected code:\n${response.correctedCode}`].filter(Boolean).join("\n")
      : "";
  }).filter(Boolean).join("\n\n");

  if (!history) return currentRequest;

  const prefix = "Earlier messages in this chat:\n";
  const currentLabel = "\n\nCurrent user message:\n";
  const historyLength = maxRequestLength - prefix.length - currentLabel.length - currentRequest.length;
  if (historyLength < 64) return currentRequest;

  return `${prefix}${history.slice(-historyLength)}${currentLabel}${currentRequest}`;
}

function Section({ title, children }) {
  return (
    <section className={styles.responseSection}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function CodeBlock({ code, language }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeBlockHeader}>
        <span>{language || "Code"} · Corrected code</span>
        <button onClick={copy} type="button">
          {copied ? "Copied ✓" : "Copy Corrected Code"}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

function AssistantResponse({ result, language, originalCode, onApply, onRetry }) {
  const [copied, setCopied] = useState(false);
  const [showDifferences, setShowDifferences] = useState(false);
  if (!result) return null;
  const taskLabel = result.detectedTask?.trim();
  const isConversation = /^(conversation|general question|general knowledge|casual conversation)$/i.test(taskLabel || "");
  const responseText = [
    result.summary,
    result.identifiedProblems?.length && `Problems found:\n${result.identifiedProblems.join("\n")}`,
    result.explanation && `Explanation:\n${result.explanation}`,
    result.suggestedSolution && `Suggested solution:\n${result.suggestedSolution}`,
    result.improvementSuggestions?.length && `Suggestions:\n${result.improvementSuggestions.join("\n")}`,
  ].filter(Boolean).join("\n\n");

  async function copyResponse() {
    try {
      await navigator.clipboard.writeText(responseText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  async function copyExplanation() {
    try {
      await navigator.clipboard.writeText(result.explanation || result.summary || '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.assistantResponse}>
      <div className={styles.responseToolbar}>{taskLabel && !isConversation ? <span>{taskLabel}</span> : <span>AI response</span>}<button type="button" onClick={copyResponse}>{copied ? "Copied ✓" : "Copy response"}</button></div>
      {result.summary && <p className={styles.responseSummary}>{result.summary}</p>}
      {Array.isArray(result.problems) && result.problems.length > 0 ? (
        <Section title="Problems found">
          <ul>{result.problems.map((problem, index) => <li key={`${problem.line}-${index}`}>
            {problem.line ? `Line ${problem.line} · ` : ''}{problem.severity} · {problem.certainty} · {problem.description}
          </li>)}</ul>
        </Section>
      ) : Array.isArray(result.identifiedProblems) && result.identifiedProblems.length > 0 && (
        <Section title="What I found">
          <ul>
            {result.identifiedProblems.map((problem, index) => <li key={`${problem}-${index}`}>{problem}</li>)}
          </ul>
        </Section>
      )}
      {result.explanation && <Section title="Explanation"><p>{result.explanation}</p></Section>}
      {result.suggestedSolution && <Section title="Suggested solution"><p>{result.suggestedSolution}</p></Section>}
      {originalCode && <details className={styles.messageDetails}><summary>View original code</summary><pre>{originalCode}</pre></details>}
      {result.correctedCode && <div className={styles.responseCode}>
        <CodeBlock code={result.correctedCode} language={language} />
        <div className={styles.responseActions}>
          <button type="button" onClick={() => setShowDifferences((value) => !value)}>{showDifferences ? 'Hide Differences' : 'View Differences'}</button>
          <button type="button" onClick={() => onApply?.(result.correctedCode)}>Apply Changes</button>
        </div>
        {showDifferences && <div className={styles.differenceGrid}>
          <div><strong>Original</strong><pre>{originalCode || '(No original code)'}</pre></div>
          <div><strong>Corrected</strong><pre>{result.correctedCode}</pre></div>
        </div>}
      </div>}
      <div className={styles.responseActions}><button type="button" onClick={copyExplanation}>{copied ? 'Copied ✓' : 'Copy Explanation'}</button></div>
      <div className={styles.responseActions}><button type="button" onClick={onRetry}>Try Again</button></div>
      {result.needsClarification && <Section title="More detail needed"><p>{result.explanation || result.summary}</p></Section>}
      {result.verification && <Section title="Verification"><p>{result.verification.status === 'not_run' ? 'Not run' : result.verification.status} · {result.verification.message}</p></Section>}
      {Array.isArray(result.improvementSuggestions) && result.improvementSuggestions.length > 0 && (
        <Section title="Suggestions">
          <ul>
            {result.improvementSuggestions.map((suggestion, index) => <li key={`${suggestion}-${index}`}>{suggestion}</li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}

function UserMessage({ message }) {
  return (
    <div className={styles.userMessageRow}>
      <div className={styles.userMessageContent}>
        <div className={styles.userBubble}>
          {message.text && <p>{message.text}</p>}
          {!message.text && message.code && <p>Please review this {message.language || "code"}.</p>}
          {!message.text && !message.code && message.errorMessage && <p>Please explain this error message.</p>}
          {message.code && (
            <details className={styles.messageDetails}>
              <summary>View attached {message.language || "code"}</summary>
              <pre>{message.code}</pre>
            </details>
          )}
          {message.errorMessage && (
            <details className={styles.messageDetails}>
              <summary>View attached error</summary>
              <pre>{message.errorMessage}</pre>
            </details>
          )}
        </div>
        {message.createdAt && <time className={styles.messageTime} dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>}
      </div>
    </div>
  );
}

function Suggestion({ title, detail, icon, onClick }) {
  return (
    <button className={styles.suggestionCard} onClick={onClick} type="button">
      <span className={styles.suggestionIcon}>{icon}</span>
      <span className={styles.suggestionCopy}><strong>{title}</strong><span>{detail}</span></span>
    </button>
  );
}

export function AuthFrame() {
  const router = useRouter();
  const { user, usage, setUsage, clearSession, showToast, clearToast } = useAuth();
  const [initialChat] = useState(() => ({ id: "initial-chat", title: "New chat", messages: [], updatedAt: Date.now() }));
  const [chats, setChats] = useState(() => [initialChat]);
  const [activeChatId, setActiveChatId] = useState(initialChat.id);
  const [request, setRequest] = useState("");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("JavaScript");
  const [task, setTask] = useState("auto");
  const [errorMessage, setErrorMessage] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [showError, setShowError] = useState(false);
  const [sending, setSending] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileView, setMobileView] = useState("chat");
  const [composerMode, setComposerMode] = useState("chat");
  const [chatSearch, setChatSearch] = useState("");
  const [provider, setProvider] = useState("gemini");
  const [model, setModel] = useState(providerModels.gemini[0].id);
  const [loadingConversationId, setLoadingConversationId] = useState(null);
  const requestRef = useRef(null);
  const endRef = useRef(null);

  const activeChat = chats.find((chat) => chat.id === activeChatId) || chats[0];
  const activeMessages = activeChat?.messages || [];
  const visibleChats = chats.filter((chat) => chat.title.toLowerCase().includes(chatSearch.trim().toLowerCase()));
  const dailyLimit = usage?.limit ?? 20;
  const remaining = usage?.remaining ?? dailyLimit;
  const resetLabel = usage?.resetsAt
    ? new Date(usage.resetsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: "UTC" })
    : "00:00";

  useEffect(() => {
    apiRequest("/api/usage").then((response) => setUsage(response.data)).catch((requestError) => {
      if (requestError.status === 401) router.replace("/login");
      else showToast(requestError.message);
    });
  }, [router, setUsage, showToast]);

  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/conversations').then((response) => {
      if (cancelled || !response.data?.length) return;
      const summaries = response.data.map((conversation) => ({
        id: conversation.conversationId,
        title: conversation.title,
        messages: [],
        updatedAt: new Date(conversation.updatedAt).getTime(),
        loaded: false,
      }));
      setChats(summaries);
      setActiveChatId(summaries[0].id);
      return apiRequest(`/api/conversations/${encodeURIComponent(summaries[0].id)}`).then((details) => {
        if (cancelled) return;
        setChats((current) => current.map((chat) => chat.id === summaries[0].id
          ? { ...chat, messages: hydrateConversationMessages(details.data.messages), loaded: true }
          : chat));
      });
    }).catch((error) => {
      frontendLog('Conversation history could not be loaded.', { status: error.status }, 'warn');
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeChatId, activeMessages.length, sending]);

  function clearComposer() {
    setRequest("");
    setCode("");
    setErrorMessage("");
    setShowCode(false);
    setShowError(false);
    setTask('auto');
  }

  function newChat() {
    if (sending) return;
    const chat = makeChat();
    setChats((current) => [chat, ...current]);
    setActiveChatId(chat.id);
    clearComposer();
    clearToast();
    setMobileNav(false);
    setMobileView("editor");
    setComposerMode("chat");
    setTask("auto");
    setChatSearch("");
    requestRef.current?.focus();
  }

  async function openChat(chatId) {
    if (sending) return;
    setActiveChatId(chatId);
    clearComposer();
    setMobileNav(false);
    setMobileView("chat");
    const chat = chats.find((item) => item.id === chatId);
    if (chat?.loaded !== false) return;
    setLoadingConversationId(chatId);
    try {
      const response = await apiRequest(`/api/conversations/${encodeURIComponent(chatId)}`);
      setChats((current) => current.map((item) => item.id === chatId
        ? { ...item, messages: hydrateConversationMessages(response.data.messages), loaded: true }
        : item));
    } catch (error) {
      showToast(error.message);
    } finally {
      setLoadingConversationId(null);
    }
  }

  function populateRequest(value, mode = "chat") {
    setRequest(value);
    setComposerMode(mode);
    setShowCode(mode === "code");
    setShowError(mode === "error");
    if (mode === 'code') setTask('fix_bugs');
    if (mode === 'error') setTask('error_analysis');
    setMobileView("editor");
    setMobileNav(false);
  }

  async function ask(event) {
    event.preventDefault();
    clearToast();

    const userText = request.trim();
    const submittedCode = showCode ? code.trim() : "";
    const submittedError = showError ? errorMessage.trim() : "";
    if (!userText && !submittedCode && !submittedError) {
      showToast("Type a message or attach code or an error to get started.");
      requestRef.current?.focus();
      return;
    }
    if (usage && usage.remaining <= 0) {
      showToast(`You have used all ${dailyLimit} daily questions. Your allowance resets at midnight UTC.`);
      return;
    }
    if (!activeChat) return;

    const chatId = activeChat.id;
    const currentRequest = userText || (submittedCode ? "Please review the attached code." : "Please analyze the attached error message.");
    const fullRequest = buildConversationRequest(activeMessages, currentRequest);
    const userMessage = {
      id: makeId(),
      role: "user",
      createdAt: Date.now(),
      text: userText,
      code: submittedCode,
      language,
      errorMessage: submittedError,
      task,
    };

    setChats((current) => current.map((chat) => chat.id === chatId
      ? {
        ...chat,
        title: chat.messages.length ? chat.title : makeChatTitle(userText || (submittedCode ? `Review ${language} code` : "Analyze error")),
        messages: [...chat.messages, userMessage],
        updatedAt: Date.now(),
      }
      : chat));
    clearComposer();
    setMobileView("chat");
    setSending(true);
    frontendLog('AI request submitted.', { provider, model, task, language, codeCharacters: submittedCode.length });
    frontendLog(`Selected provider: ${provider}.`);
    frontendLog(`Selected task: ${task}.`);

    try {
      frontendLog('API request started.');
      const response = await apiRequest("/api/agent/ask", {
        method: "POST",
        body: JSON.stringify({ request: fullRequest, userText, code: submittedCode, language, errorMessage: submittedError, provider, model, task, conversationId: chatId }),
      });
      frontendLog('API response received.', { status: response.status, requestId: response.requestId });
      setChats((current) => current.map((chat) => chat.id === chatId
        ? { ...chat, messages: [...chat.messages, { id: makeId(), role: "assistant", createdAt: Date.now(), provider, model, language, originalCode: submittedCode, originalError: submittedError, requestText: userText, task, response: response.data }], updatedAt: Date.now(), loaded: true }
        : chat));
      setUsage(response.usage);
      frontendLog('AI result rendered.', { conversationId: response.conversationId });
    } catch (requestError) {
      frontendLog('API request failed.', { status: requestError.status, requestId: requestError.body?.requestId }, 'error');
      showToast(requestError.message);
      try {
        const latestUsage = await apiRequest("/api/usage");
        setUsage(latestUsage.data);
      } catch {
        // Keep the current usage display if the backend is unavailable.
      }
    } finally {
      setSending(false);
    }
  }

  function applyCorrection(correctedCode) {
    setCode(correctedCode);
    setShowCode(true);
    setComposerMode('code');
    setMobileView('editor');
    showToast('Corrected code is in the editor. The original remains in the conversation.');
  }

  function retryFix(message) {
    setCode(message.originalCode || '');
    setLanguage(message.language || 'JavaScript');
    setRequest(message.requestText || '');
    setErrorMessage(message.originalError || '');
    setShowCode(Boolean(message.originalCode));
    setComposerMode(message.originalCode ? 'code' : message.originalError ? 'error' : 'chat');
    setShowError(Boolean(message.originalError));
    setTask(message.task || 'auto');
    setMobileView('editor');
  }

  function handleComposerKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function logout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear the local view even if the network is unavailable.
    }
    clearSession();
    router.replace("/login");
  }

  return (
    <main className={styles.appShell}>
      <aside className={`${styles.sidebar} ${mobileNav ? styles.sidebarOpen : ""}`} aria-label="Conversation sidebar">
        <div className={styles.sidebarTop}>
          <Link href="/assistant" className={styles.appBrand}><BrandMark /><span>AI Code Fix Agent<small>AI DEVELOPER ASSISTANT</small></span></Link>
          <button className={styles.newChatButton} onClick={newChat} disabled={sending} type="button"><span>＋</span>New chat</button>
          <div className={styles.historyHeading}><span>THIS SESSION</span><span>{chats.length}</span></div>
          <label className={styles.chatSearch}>
            <span aria-hidden="true">⌕</span>
            <input type="search" value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" />
          </label>
          <nav className={styles.chatHistory} aria-label="Recent chats">
            {visibleChats.map((chat) => <button key={chat.id} className={`${styles.chatHistoryItem} ${chat.id === activeChatId ? styles.chatActive : ""}`} onClick={() => openChat(chat.id)} disabled={sending} type="button"><span aria-hidden="true">◦</span><span>{chat.title}</span></button>)}
            {visibleChats.length === 0 && <p className={styles.noChats}>{chatSearch ? "No matching conversations" : "Your conversations will appear here"}</p>}
          </nav>
        </div>
        <div className={styles.sidebarBottom}>
          <div className={styles.usageCard}>
            <div className={styles.usageHeading}><span>DAILY USAGE</span><span>UTC RESET · {resetLabel}</span></div>
            <div className={styles.usageValue}><strong>{remaining}</strong><span>questions remaining</span><small>of {dailyLimit}</small></div>
            <div className={styles.usageTrack}><span style={{ width: `${dailyLimit > 0 ? Math.max(0, Math.min(100, ((dailyLimit - remaining) / dailyLimit) * 100)) : 0}%` }} /></div>
          </div>
          <div className={styles.profileRow}>
            <div className={styles.profileAvatar}>{user?.name?.slice(0, 1).toUpperCase() || "U"}</div>
            <div className={styles.profileInfo}><strong>{user?.name || "Developer"}</strong><span>{user?.email}</span></div>
            <button className={styles.logoutButton} onClick={logout} title="Sign out" aria-label="Sign out" type="button">↗</button>
          </div>
        </div>
      </aside>

      {mobileNav && <button className={styles.sidebarScrim} onClick={() => setMobileNav(false)} aria-label="Close navigation" type="button" />}

      <section className={styles.appMain}>
        <header className={styles.topbar}>
          <div className={styles.topbarTitle}>
            <button className={styles.menuButton} onClick={() => setMobileNav(true)} aria-label="Open navigation" type="button">☰</button>
            <div><span>AI WORKSPACE</span><strong>{activeChat?.title || "New chat"}</strong></div>
          </div>
          <div className={styles.providerControls}>
            <label>Provider<select aria-label="AI provider" value={provider} onChange={(event) => { const nextProvider = event.target.value; setProvider(nextProvider); setModel(providerModels[nextProvider][0].id); }} disabled={sending}>
              <option value="gemini">Google Gemini</option><option value="nvidia">NVIDIA NIM</option>
            </select></label>
            <label>Model<select aria-label="AI model" value={model} onChange={(event) => setModel(event.target.value)} disabled={sending}>
              {providerModels[provider].map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select></label>
          </div>
          <div className={styles.topbarProfile}><span>{user?.name || user?.email}</span><button onClick={logout} type="button">Sign out</button></div>
        </header>

        <div className={styles.mobileViewTabs} role="tablist" aria-label="Workspace panels">
          <button type="button" role="tab" aria-selected={mobileView === "chat"} className={mobileView === "chat" ? styles.selectedMobileTab : ""} onClick={() => setMobileView("chat")}>Conversation</button>
          <button type="button" role="tab" aria-selected={mobileView === "editor"} className={mobileView === "editor" ? styles.selectedMobileTab : ""} onClick={() => setMobileView("editor")}>Code & Ask AI</button>
        </div>

        <div className={styles.workbench}>
          <section className={`${styles.conversationPanel} ${mobileView === "chat" ? styles.mobilePanelActive : ""}`} aria-label="AI conversation">
            <div className={styles.panelHeading}><div><span className={styles.panelEyebrow}>CONVERSATION</span><h1>{activeMessages.length ? activeChat?.title : "Your AI Coding Assistant"}</h1></div><span className={styles.liveModel}><i />{provider === "gemini" ? "Gemini" : "NVIDIA NIM"}</span></div>
            <div className={styles.conversationScroll} aria-live="polite">
              {activeMessages.length === 0 ? (
                <div className={styles.welcome}>
                  <div className={styles.welcomeMark}><BrandMark /></div>
                  <p className={styles.welcomeKicker}>AI DEVELOPER ASSISTANT</p>
                  <h2>What are we building today?</h2>
                  <p className={styles.welcomeDescription}>Ask questions, debug code, understand errors, or improve your development workflow.</p>
                  <div className={styles.suggestionGrid}>
                    <Suggestion title="Find bugs in my code" detail="Track down unexpected behavior" icon="⌕" onClick={() => populateRequest("Find the bug in this code and suggest a fix.", "code")} />
                    <Suggestion title="Explain this function" detail="Get a clear, simple walkthrough" icon="ƒ" onClick={() => populateRequest("Explain this function in simple terms: ", "code")} />
                    <Suggestion title="Review my React component" detail="Look for issues and improvements" icon="◫" onClick={() => { setLanguage("JavaScript"); populateRequest("Review my React component and suggest improvements.", "code"); }} />
                    <Suggestion title="Optimize my Node.js API" detail="Explore performance improvements" icon="↗" onClick={() => populateRequest("Review this Node.js API for performance improvements: ", "code")} />
                    <Suggestion title="Understand an error" detail="Explain what an error means" icon="!" onClick={() => populateRequest("Help me understand this error message: ", "error")} />
                    <Suggestion title="Ask a programming question" detail="Get unstuck on a coding concept" icon="?" onClick={() => populateRequest("I have a programming question: ")} />
                  </div>
                </div>
              ) : (
                <div className={styles.messageList}>
                  {loadingConversationId === activeChatId && <div className={styles.thinking}><span className={styles.thinkingMark}><BrandMark /></span><span><strong>Loading conversation…</strong></span></div>}
                  {activeMessages.map((message) => message.role === "user"
                    ? <UserMessage key={message.id} message={message} />
                    : <article key={message.id} className={styles.assistantMessage}><div className={styles.assistantAvatar}><BrandMark /></div><div className={styles.assistantMessageBody}><div className={styles.assistantLabel}>AI Code Fix Agent <span>{message.provider === "nvidia" ? "NVIDIA NIM" : "Google Gemini"} · {providerModels[message.provider || "gemini"].find((option) => option.id === message.model)?.label || "AI"}</span>{message.createdAt && <time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>}</div><AssistantResponse result={message.response} language={message.language} originalCode={message.originalCode} onApply={applyCorrection} onRetry={() => retryFix(message)} /></div></article>)}
                  {sending && <div className={styles.thinking}><span className={styles.thinkingMark}><BrandMark /></span><span><strong>Sending request and waiting for the selected AI model…</strong><i className={styles.thinkingDots}><b /><b /><b /></i></span></div>}
                </div>
              )}
              <div ref={endRef} />
            </div>
            <footer className={styles.conversationFooter}><span>AI can make mistakes. Review suggestions before applying.</span><button type="button" onClick={() => setMobileView("editor")}>Add code or ask a question <span>→</span></button></footer>
          </section>

          <aside className={`${styles.contextPanel} ${mobileView === "editor" ? styles.mobilePanelActive : ""}`} aria-label="Request and code editor">
            <div className={styles.contextHeading}><div><span className={styles.panelEyebrow}>NEW REQUEST</span><h2>Ask AI</h2></div><span className={styles.autoDetect}>REQUEST · {composerMode.toUpperCase()}</span></div>
            <form className={styles.requestForm} onSubmit={ask}>
              <div className={styles.composerModes} role="tablist" aria-label="Request type">
                <button type="button" role="tab" aria-selected={composerMode === "chat"} className={composerMode === "chat" ? styles.composerModeActive : ""} onClick={() => { setComposerMode("chat"); setShowCode(false); setShowError(false); setTask('auto'); }}>Chat</button>
                <button type="button" role="tab" aria-selected={composerMode === "code"} className={composerMode === "code" ? styles.composerModeActive : ""} onClick={() => { setComposerMode("code"); setShowCode(true); setShowError(false); setTask('fix_bugs'); }}>Code</button>
                <button type="button" role="tab" aria-selected={composerMode === "error"} className={composerMode === "error" ? styles.composerModeActive : ""} onClick={() => { setComposerMode("error"); setShowError(true); setShowCode(false); setTask('error_analysis'); }}>Error</button>
              </div>
              <label className={styles.requestLabel} htmlFor="agent-request">What are you working on?</label>
              <textarea id="agent-request" ref={requestRef} className={styles.requestInput} value={request} onChange={(event) => setRequest(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder={composerMode === "code" ? "What should I look for in your code?" : composerMode === "error" ? "What would you like to know about this error?" : "Ask a question or describe a task…"} rows={4} maxLength={maxRequestLength} disabled={sending} />
              <div className={styles.charCount}>{request.length.toLocaleString()} / {maxRequestLength.toLocaleString()}</div>
              <label className={styles.taskSelector} htmlFor="agent-task">Task
                <select id="agent-task" value={task} onChange={(event) => setTask(event.target.value)} disabled={sending}>
                  {taskOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </label>
              <div className={styles.contextActions}>
                <span>ADD CONTEXT</span>
                <button className={showCode ? styles.contextChipActive : ""} onClick={() => { const next = !showCode; setShowCode(next); if (next) { setTask('fix_bugs'); setComposerMode('code'); } else if (!showError) setComposerMode('chat'); }} type="button" disabled={sending} aria-pressed={showCode}><span>＋</span> Code</button>
                <button className={showError ? styles.contextChipActive : ""} onClick={() => { const next = !showError; setShowError(next); if (next) { setTask('error_analysis'); setComposerMode('error'); } else if (!showCode) setComposerMode('chat'); }} type="button" disabled={sending} aria-pressed={showError}><span>＋</span> Error</button>
              </div>

              {showCode && <div className={styles.editorCard}>
                <div className={styles.editorToolbar}><label htmlFor="language">CODE SNIPPET</label><select id="language" value={language} onChange={(event) => setLanguage(event.target.value)} disabled={sending}><option>JavaScript</option><option>TypeScript</option><option>Python</option><option>Java</option><option>C#</option><option>Go</option><option>Rust</option><option>SQL</option><option>Other</option></select></div>
                <textarea className={styles.codeInput} value={code} onChange={(event) => setCode(event.target.value)} placeholder="Paste your code here…" rows={10} maxLength={maxRequestLength} spellCheck="false" disabled={sending} aria-label="Code snippet" />
                <div className={styles.editorTools}><span>{code.length.toLocaleString()} / {maxRequestLength.toLocaleString()}</span><button type="button" onClick={() => setCode("function findUser(users, id) {\n  return users.find((user) => user.id === id);\n}")} disabled={sending}>Load example</button><button type="button" onClick={() => setCode("")} disabled={sending}>Clear code</button></div>
              </div>}

              {showError && <div className={styles.errorCard}><div className={styles.errorToolbar}><label htmlFor="error-message">ERROR MESSAGE / STACK TRACE</label><button type="button" onClick={() => setErrorMessage("")} disabled={sending}>Clear</button></div><textarea id="error-message" value={errorMessage} onChange={(event) => setErrorMessage(event.target.value)} placeholder="Paste the error message or stack trace…" rows={4} maxLength={maxRequestLength} disabled={sending} /><div className={styles.errorCharCount}>{errorMessage.length.toLocaleString()} / {maxRequestLength.toLocaleString()}</div></div>}

              <div className={styles.submitRow}><span>Up to 50,000 characters per field</span><button className={styles.sendButton} type="submit" disabled={sending} aria-busy={sending}>{sending ? <><span className={styles.sendSpinner} />Sending…</> : <>{showCode && task === 'fix_bugs' ? 'Fix My Code' : 'Ask AI'} <span aria-hidden="true">↑</span></>}</button></div>
            </form>
            <div className={styles.providerFootnote}><span>↗</span> Requests use the selected provider and model above.</div>
          </aside>
        </div>
      </section>
    </main>
  );
}

function BrandMark() {
  return <span className={styles.brandMark}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 3v18M3 12h18M5.64 5.64l12.72 12.72m0-12.72L5.64 18.36" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" /></svg></span>;
}
