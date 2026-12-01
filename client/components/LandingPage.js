"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./LandingPage.module.css";
import { useAuth } from "./AuthProvider.js";

const examples = [
  {
    name: "Return from loop",
    file: "findUser.js",
    prompt: "Find the bug in this JavaScript function and suggest a fix.",
    issue: "The return only exits the forEach callback, so findUser itself returns undefined.",
    fix: "Use Array.find() to return the matching user from the function.",
    original: [
      { text: "function findUser(users, id) {" },
      { text: "  users.forEach((user) => {", type: "removed" },
      { text: "    if (user.id === id) {", type: "removed" },
      { text: "      return user;", type: "removed" },
      { text: "    }", type: "removed" },
      { text: "  });", type: "removed" },
      { text: "}", type: "removed" },
    ],
    suggested: [
      { text: "function findUser(users, id) {" },
      { text: "  return users.find((user) => user.id === id) ?? null;", type: "added" },
      { text: "}" , type: "added" },
    ],
  },
  {
    name: "Last item boundary",
    file: "lastItem.js",
    prompt: "Why does this function return undefined for the last item?",
    issue: "Array indexes end at length - 1. Using items.length reads one position beyond the array.",
    fix: "Subtract one from the array length, and return null for an empty array.",
    original: [
      { text: "function lastItem(items) {" },
      { text: "  return items[items.length];", type: "removed" },
      { text: "}" , type: "removed" },
    ],
    suggested: [
      { text: "function lastItem(items) {" },
      { text: "  if (items.length === 0) return null;", type: "added" },
      { text: "  return items[items.length - 1];", type: "added" },
      { text: "}" , type: "added" },
    ],
  },
];

const capabilities = ["Bug Detection", "Code Explanation", "Code Review", "Code Optimization", "Error Analysis"];
const modelProviders = [
  { name: "Google Gemini", tag: "GOOGLE AI", mark: "G", models: ["Gemini 2.5 Flash", "Gemini 2.5 Pro", "Gemini 2.5 Flash-Lite"] },
  { name: "NVIDIA NIM", tag: "NVIDIA", mark: "N", models: ["Nemotron 3 Nano Omni", "Nemotron 3.5 Super VL", "GLM 5.3 Flash"] },
];
const languages = ["JavaScript", "TypeScript", "Python", "Java", "C#", "Go", "Rust", "SQL"];

export default function LandingPage() {
  const { user } = useAuth();
  const tryHref = user ? "/assistant" : "/register";

  return (
    <main className={styles.page}>
      <header className={styles.navbar}>
        <div className={styles.navInner}>
          <Link className={styles.brand} href="/" aria-label="AI Code Fix Agent home"><BrandMark /><span>AI Code Fix Agent</span></Link>
          <nav className={styles.navLinks} aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#examples">Examples</a>
            <a href="#pricing">Pricing</a>
            <a href="#resources">Resources</a>
          </nav>
          <div className={styles.navActions}><Link href="/login" className={styles.signIn}>Sign In</Link><Link href="/assistant" className={styles.navCta}>Try AI Agent <ArrowIcon /></Link></div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}><span className={styles.statusDot} />YOUR AI-POWERED CODING ASSISTANT</div>
          <h1>Build Better Code.<br /><span>Fix Bugs Smarter</span> with AI.</h1>
          <p>Debug, understand, review, and improve your code with an AI assistant built for the way developers work.</p>
          <div className={styles.heroActions}><Link href={tryHref} className={styles.primaryButton}>Start Building <ArrowIcon /></Link><a href="#features" className={styles.secondaryButton}>Explore Features <span aria-hidden="true">↓</span></a></div>
          <div className={styles.trustLine}><span aria-hidden="true">✦</span> Your coding companion for everyday development</div>
        </div>
        <div className={styles.heroRings} aria-hidden="true"><i /><i /><i /></div>
      </section>

      <section id="examples" className={styles.workspaceSection} aria-labelledby="workspace-heading">
        <div className={styles.sectionIntro}>
          <div className={styles.sectionKicker}>A LOOK INSIDE</div>
          <h2 id="workspace-heading">A workspace that helps you <span>move forward.</span></h2>
          <p>See how a coding question becomes an understandable diagnosis and a suggested change.</p>
        </div>
        <WorkspacePreview />
        <div className={styles.capabilityStrip} id="resources" aria-label="Ways the assistant can help">
          {capabilities.map((label, index) => <span key={label}><i aria-hidden="true">{["⌕", "◉", "⌘", "↗", "⌁"][index]}</i>{label}</span>)}
        </div>
      </section>

      <section id="features" className={styles.featuresSection}>
        <div className={styles.featuresHeading}><div className={styles.sectionKicker}>BUILT FOR THE MOMENT YOU GET STUCK</div><h2>From first question to<br /><span>confident next step.</span></h2></div>
        <div className={styles.featureGrid}>
          <Feature number="01" icon="⌕" title="Find the issue" text="Share a snippet or an error message and get help tracing what is going wrong." />
          <Feature number="02" icon="{ }" title="Understand the fix" text="Get an explanation of why an issue happens, alongside a suggested correction." />
          <Feature number="03" icon="✦" title="Keep your flow" text="Ask follow-up questions with the conversation context close at hand." />
        </div>
      </section>

      <section id="how-it-works" className={styles.stepsSection}>
        <div className={styles.sectionIntro}><div className={styles.sectionKicker}>HOW IT WORKS</div><h2>Bring a question.<br /><span>Leave with a direction.</span></h2></div>
        <div className={styles.stepsGrid}>
          <Step number="01" title="Share what you have" text="Describe the problem, paste a code snippet, or add an error message." />
          <Step number="02" title="Choose your AI" text="Use a supported Google Gemini or NVIDIA model in the workbench." />
          <Step number="03" title="Review the suggestion" text="Read the explanation, ask a follow-up, and decide what to apply." />
        </div>
      </section>

      <section id="providers" className={styles.providersSection}>
        <div className={styles.providersHeading}><div><div className={styles.sectionKicker}>FLEXIBLE AI, FAMILIAR TOOLS</div><h2>Choose a model.<br /><span>Work in your language.</span></h2></div><p>Switch providers and models in the live workbench, then share code in the language you’re using.</p></div>
        <div className={styles.providerGrid}>{modelProviders.map((provider) => <ProviderCard key={provider.name} provider={provider} />)}</div>
        <div className={styles.languagesPanel}><span className={styles.languagesTitle}>CODE LANGUAGES</span><div className={styles.languageChips}>{languages.map((language) => <span key={language}>{language}</span>)}</div></div>
      </section>

      <section id="pricing" className={styles.pricingSection}>
        <div className={styles.pricingCard}><div><div className={styles.sectionKicker}>GET STARTED</div><h2>Help for your next tricky line of code.</h2><p>Create an account to open the live workbench. Your current daily question allowance is shown there.</p></div><Link href={tryHref} className={styles.primaryButton}>{user ? "Open the Workbench" : "Create Your Account"}<ArrowIcon /></Link></div>
      </section>

      <footer className={styles.footer}><Link className={styles.brand} href="/"><BrandMark /><span>AI Code Fix Agent</span></Link><span>Your code stays private. We never run submitted code.</span><div><Link href="/login">Sign in</Link><span>© {new Date().getFullYear()} AI Code Fix Agent</span></div></footer>
    </main>
  );
}

function WorkspacePreview() {
  const [exampleIndex, setExampleIndex] = useState(0);
  const [decision, setDecision] = useState("pending");
  const [activePanel, setActivePanel] = useState("chat");
  const [copied, setCopied] = useState(false);
  const example = examples[exampleIndex];
  const displayedRows = decision === "accepted"
    ? [...example.original.filter((row) => row.type !== "removed"), ...example.suggested.filter((row) => row.type === "added")]
    : decision === "rejected"
      ? example.original.map((row) => ({ ...row, type: undefined }))
      : [...example.original, ...example.suggested.filter((row) => row.type === "added")];
  const codeToCopy = decision === "rejected"
    ? example.original.map((row) => row.text).join("\n")
    : [...example.original.filter((row) => row.type !== "removed"), ...example.suggested.filter((row) => row.type === "added")].map((row) => row.text).join("\n");

  function changeExample(event) {
    setExampleIndex(Number(event.target.value));
    setDecision("pending");
    setCopied(false);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(codeToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function resetConversation() {
    setDecision("pending");
    setActivePanel("chat");
    setCopied(false);
  }

  return (
    <div className={styles.workspace}>
      <div className={styles.workspaceToolbar}>
        <div className={styles.workspaceBrand}><BrandMark small /><div><strong>AI Code Fix Agent</strong><span>Workspace preview · Demo content</span></div></div>
        <div className={styles.projectDetails}><span className={styles.projectName}><i aria-hidden="true" />bug-fix-playground</span><span className={styles.toolbarDivider} /><span className={styles.languageTag}>JS JavaScript</span><span className={styles.providerTag}>Gemini · demo</span></div>
        <div className={styles.toolbarActions}><button type="button" className={styles.iconButton} aria-label="Preview settings" title="Preview settings"><SettingsIcon /></button><button type="button" className={styles.newConversation} onClick={resetConversation}><span aria-hidden="true">＋</span> New conversation</button></div>
      </div>

      <div className={styles.mobilePanelTabs} role="tablist" aria-label="Workspace preview panels">
        <button type="button" role="tab" aria-selected={activePanel === "chat"} className={activePanel === "chat" ? styles.selectedTab : ""} onClick={() => setActivePanel("chat")}>AI Chat</button>
        <button type="button" role="tab" aria-selected={activePanel === "code"} className={activePanel === "code" ? styles.selectedTab : ""} onClick={() => setActivePanel("code")}>Code Editor</button>
      </div>

      <div className={styles.workspaceBody}>
        <section className={`${styles.chatPanel} ${activePanel === "chat" ? styles.panelActive : ""}`} aria-label="AI chat demonstration">
          <div className={styles.panelHeader}><div><span className={styles.panelTitle}>AI Assistant</span><span className={styles.taskPill}>Bug detection</span></div><label className={styles.exampleSelect}>Example<select value={exampleIndex} onChange={changeExample} aria-label="Choose preview example">{examples.map((item, index) => <option value={index} key={item.name}>{item.name}</option>)}</select></label></div>
          <div className={styles.chatMessages}>
            <div className={styles.userMessage}><span className={styles.avatarUser}>You</span><p>{example.prompt}</p></div>
            <div className={styles.assistantMessage}><span className={styles.avatarAssistant}><BrandMark small /></span><div className={styles.assistantCopy}><div className={styles.assistantName}>AI Code Fix Agent <span>DEMO RESPONSE</span></div><p>I found an issue in your function. Here’s what’s happening and how you could fix it.</p><div className={styles.analysisBlock}><strong><span>01</span> Detected issue</strong><p>{example.issue}</p></div><div className={styles.analysisBlock}><strong><span>02</span> Recommended solution</strong><p>{example.fix}</p></div><details className={styles.whyDetails}><summary>Why this happens</summary><p>The function’s return behavior does not match the intended result. The suggested version handles the result directly and makes the edge case explicit.</p></details></div></div>
          </div>
          <div className={styles.composer}><div className={styles.composerHint}>Demo preview · This is illustrative content, not a live AI response.</div><div className={styles.composerField}><span>Ask a follow-up in the live workbench…</span><span className={styles.attachLabel}><span aria-hidden="true">＋</span> Attach code</span><Link href="/assistant" aria-label="Open the live AI workbench" title="Open the live AI workbench"><ArrowIcon /></Link></div></div>
        </section>

        <section className={`${styles.codePanel} ${activePanel === "code" ? styles.panelActive : ""}`} aria-label="Code editor demonstration">
          <div className={styles.editorHeader}><div className={styles.fileTab}><span className={styles.jsIcon}>JS</span>{example.file}<span className={styles.tabClose}>×</span></div><span className={styles.editorLanguage}>JavaScript</span></div>
          <div className={styles.diffLegend}><span><i className={styles.removedDot} /> Original</span><span><i className={styles.addedDot} /> Suggested change</span><button type="button" onClick={copyCode}>{copied ? "Copied ✓" : "Copy code"}</button></div>
          <div className={styles.codeViewport} aria-label="Code diff"><pre>{displayedRows.map((row, index) => <code key={`${index}-${row.text}`} className={row.type === "removed" ? styles.removedLine : row.type === "added" ? styles.addedLine : styles.codeLine}><span className={styles.lineNumber}>{String(index + 1).padStart(2, "0")}</span><span className={styles.lineMarker}>{row.type === "removed" ? "−" : row.type === "added" ? "+" : " "}</span><SyntaxLine text={row.text} /></code>)}</pre></div>
          <div className={styles.editorFooter}><span className={styles.decisionStatus} aria-live="polite">{decision === "accepted" ? "✓ Suggestion accepted in preview" : decision === "rejected" ? "Suggestion rejected in preview" : "AI suggested change · review before applying"}</span><div className={styles.decisionButtons}><button type="button" className={styles.rejectButton} onClick={() => setDecision("rejected")} disabled={decision === "rejected"}>Reject</button><button type="button" className={styles.acceptButton} onClick={() => setDecision("accepted")} disabled={decision === "accepted"}>Accept suggestion</button></div></div>
          <div className={styles.editorNote}>Preview only — no files are changed.</div>
        </section>
      </div>
      <div className={styles.workspaceBottom}><span><i aria-hidden="true" /> Ready to explore</span><Link href="/assistant">Open the real AI workbench <ArrowIcon /></Link></div>
    </div>
  );
}

function SyntaxLine({ text }) {
  const tokens = text.split(/(function|return|if|null|const|=>)/g);
  return <>{tokens.map((token, index) => <span key={`${token}-${index}`} className={/^(function|return|if|const)$/.test(token) ? styles.syntaxKeyword : token === "null" ? styles.syntaxNull : token === "=>" ? styles.syntaxOperator : undefined}>{token}</span>)}</>;
}

function Feature({ number, icon, title, text }) {
  return <article className={styles.featureCard}><div className={styles.featureCardTop}><span className={styles.featureIcon}>{icon}</span><span className={styles.featureNumber}>{number}</span></div><h3>{title}</h3><p>{text}</p></article>;
}

function Step({ number, title, text }) {
  return <article className={styles.step}><span className={styles.stepNumber}>{number}</span><h3>{title}</h3><p>{text}</p></article>;
}

function ProviderCard({ provider }) {
  return <article className={styles.providerCard}><div className={styles.providerCardHeader}><span className={styles.providerLogo}>{provider.mark}</span><span className={styles.providerTag}>{provider.tag}</span></div><h3>{provider.name}</h3><ul>{provider.models.map((model) => <li key={model}><span aria-hidden="true">✦</span>{model}</li>)}</ul></article>;
}

function BrandMark({ small = false }) {
  return <span className={`${styles.brandMark} ${small ? styles.brandMarkSmall : ""}`}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 3v18M3 12h18M5.64 5.64l12.72 12.72m0-12.72L5.64 18.36" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" /></svg></span>;
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function SettingsIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M8.4 2.7h3.2l.5 1.8 1.3.8 1.8-.5 1.6 2.8-1.3 1.3v1.6l1.3 1.3-1.6 2.8-1.8-.5-1.3.8-.5 1.8H8.4l-.5-1.8-1.3-.8-1.8.5-1.6-2.8 1.3-1.3V8.9L3.2 7.6l1.6-2.8 1.8.5 1.3-.8.5-1.8Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"/><circle cx="10" cy="9.7" r="2.2" stroke="currentColor" strokeWidth="1.1"/></svg>;
}
