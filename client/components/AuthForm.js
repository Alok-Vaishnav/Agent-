"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../services/api.js";
import { useAuth } from "./AuthProvider.js";
import styles from "./AuthForm.module.css";

export default function AuthForm({ mode }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const { setSession, showToast, clearToast } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    clearToast();
    if (isRegister && form.password !== form.confirmPassword) {
      showToast("Your passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const result = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(isRegister ? form : { email: form.email, password: form.password }),
      });
      setSession(result.data);
      router.replace("/assistant");
    } catch (requestError) {
      showToast(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.authPage}>
      <div className={styles.ambient} aria-hidden="true"><span /><span /></div>
      <header className={styles.authHeader}>
        <Link href="/" className={styles.brand}><BrandMark /><span>AI Code Fix Agent</span></Link>
        <Link href="/" className={styles.homeLink}><span aria-hidden="true">←</span> Back to home</Link>
      </header>

      <div className={styles.authLayout}>
        <section className={styles.story} aria-label="AI Code Fix Agent">
          <div className={styles.storyEyebrow}><span />YOUR AI CODING PARTNER</div>
          <h1>Make your next<br />fix your <span>best one.</span></h1>
          <p>Debug, understand, review, and improve your code with a little help from AI.</p>
          <div className={styles.codeCard}>
            <div className={styles.codeTop}><div><i /><i /><i /></div><span>quick-fix.js</span><b>JS</b></div>
            <pre><code><span className={styles.keyword}>function</span> <span className={styles.functionName}>shipIt</span>() {'{'}{"\n"}  <span className={styles.comment}>// less debugging, more building</span>{"\n"}  <span className={styles.keyword}>return</span> <span className={styles.string}>"fixed"</span>;{"\n"}{'}'}</code></pre>
            <div className={styles.codeStatus}><span>✦</span> A clearer path from bug to build.</div>
          </div>
          <div className={styles.storyFoot}>BUILT FOR THE MOMENT YOU GET STUCK.</div>
        </section>

        <section className={styles.formCard} aria-labelledby="auth-heading">
          <div className={styles.formIntro}>
            <div className={styles.formIcon}><BrandMark /></div>
            <p className={styles.formKicker}>{isRegister ? "GET STARTED" : "WELCOME BACK"}</p>
            <h2 id="auth-heading">{isRegister ? "Create Your Account" : "Welcome Back"}</h2>
            <p>{isRegister ? "Start debugging, understanding, and improving your code with AI." : "Continue building better code with your AI coding assistant."}</p>
          </div>

          <form className={styles.form} onSubmit={submit}>
            {isRegister && <label className={styles.field}>Full name<input autoComplete="name" name="name" value={form.name} onChange={update} minLength={2} maxLength={80} required placeholder="Alex Morgan" /></label>}
            <label className={styles.field}>Email address<input autoComplete="email" name="email" type="email" value={form.email} onChange={update} required placeholder="you@example.com" /></label>
            <label className={styles.field}>Password<span className={styles.passwordWrap}><input autoComplete={isRegister ? "new-password" : "current-password"} name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={update} minLength={8} required placeholder="At least 8 characters" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button></span></label>
            {isRegister && <label className={styles.field}>Confirm password<input autoComplete="new-password" name="confirmPassword" type={showPassword ? "text" : "password"} value={form.confirmPassword} onChange={update} minLength={8} required placeholder="Enter your password again" /></label>}
            <button className={styles.submit} type="submit" disabled={loading} aria-busy={loading}>
              {loading && <span className={styles.spinner} aria-hidden="true" />}
              {loading ? (isRegister ? "Creating account…" : "Signing you in…") : (isRegister ? "Create Account" : "Sign In")}
              {!loading && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <p className={styles.switchAuth}>{isRegister ? "Already have an account?" : "New to AI Code Fix Agent?"}<Link href={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create account"}</Link></p>
          <div className={styles.privacy}><span aria-hidden="true">◇</span>Your code stays private. We never run submitted code.</div>
        </section>
      </div>
      <footer className={styles.authFooter}>© {new Date().getFullYear()} AI Code Fix Agent · <Link href="/">Return to homepage</Link></footer>
    </main>
  );
}

function BrandMark() {
  return <span className={styles.brandMark}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 3v18M3 12h18M5.64 5.64l12.72 12.72m0-12.72L5.64 18.36" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" /></svg></span>;
}
