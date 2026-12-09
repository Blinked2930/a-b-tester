import React from "react";
import { QuizRunner } from "./components/QuizRunner";
import { ConfigBuilder } from "./components/ConfigBuilder";

export default function App() {
  const isBuilder =
    new URLSearchParams(window.location.search).get("builder") === "1";

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {isBuilder ? <ConfigBuilder /> : <QuizRunner />}
    </main>
  );
}