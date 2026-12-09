import React from "react";
import { QuizRunner } from "./components/QuizRunner";
import { LiveEditor } from "./components/LiveEditor";

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isEditor =
    params.get("editor") === "1" || window.location.pathname === "/editor";

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {isEditor ? <LiveEditor /> : <QuizRunner />}
    </main>
  );
}