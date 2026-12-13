import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Loader from "../../components/common/Loader";

export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { completeOAuthLogin } = useAuth();
  // The session token is delivered in the URL fragment, which browsers never
  // send to servers (no proxy/referrer logs), unlike a query string.
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const token = hashParams.get("token");
  const oauthError = params.get("oauth_error");
  const initialError = oauthError
    ? oauthError
    : token
      ? ""
      : "Sign-in did not return a session. Please try again.";
  const [error, setError] = useState(initialError);

  useEffect(() => {
    if (oauthError || !token) {
      window.history.replaceState({}, document.title, "/login");
      return;
    }

    window.history.replaceState({}, document.title, "/auth/callback");
    let active = true;
    completeOAuthLogin(token)
      .then((user) => {
        if (active) {
          const destination = user?.role === "owner" ? "/owner/dashboard" : "/";
          navigate(destination, { replace: true });
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message || "Could not finish sign-in. Please try again.");
      });

    return () => { active = false; };
  }, [completeOAuthLogin, navigate, oauthError, token]);

  if (error) {
    return <main className="mx-auto min-h-[65vh] max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Sign-in unsuccessful</h1>
      <p className="mt-3 text-slate-600">{error}</p>
      <Link className="mt-6 inline-block font-semibold text-blue-700 underline" to="/login">Back to login</Link>
    </main>;
  }

  return <Loader fullScreen label="Finishing secure sign-in…" />;
}
