"use client";
// A screen that hits a bug shows this instead of taking the whole app down ("Application error"
// on a blank page): what happened in plain words, a way back, and the error goes to the master
// inbox like any other (lib/errorReporter.js). app/page.js wraps every screen in it.
import { Component } from "react";
import { tx } from "../lib/i18n";
import { reportError } from "../lib/errorReporter";

export default class ViewErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { reportError(error, `screen ${this.props.view || "?"} ${String(info?.componentStack || "").split("\n").filter(Boolean)[0] || ""}`.slice(0, 200)); }
  render() {
    if (!this.state.error) return this.props.children;
    const { lang, dir, onHome } = this.props;
    return <div className="viewError" dir={dir} role="alert">
      <span aria-hidden="true">🧭</span>
      <h2>{tx(lang, "משהו השתבש במסך הזה", "Something went wrong on this screen")}</h2>
      <p>{tx(lang, "התקלה דווחה אלינו אוטומטית. אפשר לחזור לרשימת החוויות או לרענן את הדף.", "We got an automatic report. You can go back to your experiences or reload the page.")}</p>
      <div>
        {onHome && <button type="button" className="primary" onClick={() => { this.setState({ error: null }); onHome(); }}>{tx(lang, "חזרה לכל החוויות", "Back to all experiences")}</button>}
        <button type="button" onClick={() => window.location.reload()}>{tx(lang, "רענון הדף", "Reload the page")}</button>
      </div>
    </div>;
  }
}
