"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { FEATURE_DEFINITIONS, FEATURE_ORDER } from "@/lib/features";

type RiskLevel = "low" | "moderate" | "high" | "critical";

type PredictionPayload = {
  probability: number;
  riskLevel: RiskLevel;
  narrative: string;
  contributions: Array<{
    name: (typeof FEATURE_ORDER)[number];
    displayName: string;
    rawValue: number;
    weight: number;
    zScore: number;
    contribution: number;
  }>;
  recommendations: string[];
};

type ModelSummary = {
  trainingSampleCount: number;
  stats: {
    accuracy: number;
    precision: number;
    recall: number;
    auc: number;
  };
  features: Array<{
    name: string;
    description: string;
    unit: string | null;
  }>;
};

const defaultForm = {
  age: 62,
  sex: "male",
  systolicBp: 104,
  heartRate: 110,
  stElevation: 3.4,
  troponin: 16.5,
  chestPainMinutes: 80,
  riskFactors: 4,
  hasHypotension: true,
  hasDiaphoresis: true,
};

const riskPalette: Record<
  RiskLevel,
  { label: string; accent: string; card: string; border: string }
> = {
  low: {
    label: "Low Risk",
    accent: "from-emerald-500 to-emerald-600",
    card: "border-emerald-400/40 bg-emerald-50/60",
    border: "text-emerald-700",
  },
  moderate: {
    label: "Moderate Risk",
    accent: "from-amber-400 to-amber-500",
    card: "border-amber-400/40 bg-amber-50/60",
    border: "text-amber-700",
  },
  high: {
    label: "High Risk",
    accent: "from-orange-500 to-orange-600",
    card: "border-orange-400/40 bg-orange-50/60",
    border: "text-orange-700",
  },
  critical: {
    label: "Critical Risk",
    accent: "from-rose-500 to-rose-600",
    card: "border-rose-400/40 bg-rose-50/60",
    border: "text-rose-700",
  },
};

const numberFields = [
  { key: "age", label: "Age", step: 1, min: 18, max: 100 },
  { key: "systolicBp", label: "Systolic BP (mmHg)", step: 1, min: 70, max: 200 },
  { key: "heartRate", label: "Heart Rate (bpm)", step: 1, min: 40, max: 180 },
  { key: "stElevation", label: "ST Elevation (mm)", step: 0.1, min: 0, max: 10 },
  { key: "troponin", label: "hs-Troponin (ng/mL)", step: 0.1, min: 0, max: 100 },
  { key: "chestPainMinutes", label: "Chest Pain Duration (min)", step: 1, min: 0, max: 240 },
  { key: "riskFactors", label: "Major Risk Factors", step: 1, min: 0, max: 6 },
] as const;

const fetchModelSummary = async (): Promise<ModelSummary | null> => {
  try {
    const response = await fetch("/api/predict", {
      method: "GET",
    });
    if (!response.ok) {
      return null;
    }
    const payload = await response.json();
    return payload.model as ModelSummary;
  } catch {
    return null;
  }
};

const formatPercent = (value: number) =>
  `${(value * 100).toLocaleString(undefined, {
    maximumFractionDigits: 1,
  })}%`;

const classNames = (...tokens: Array<string | false | null>) =>
  tokens.filter(Boolean).join(" ");

export default function Home() {
  const [formState, setFormState] = useState(defaultForm);
  const [prediction, setPrediction] = useState<PredictionPayload | null>(null);
  const [summary, setSummary] = useState<ModelSummary | null>(null);
  const [isSubmitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchModelSummary().then((model) => {
      if (model) setSummary(model);
    });
  }, []);

  const handleNumberChange =
    (key: keyof typeof formState) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const numericValue = Number(event.target.value);
      setFormState((previous) => ({ ...previous, [key]: numericValue }));
    };

  const handleToggleChange = (key: "hasHypotension" | "hasDiaphoresis") => () => {
    setFormState((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const handleSexChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value === "female" ? "female" : "male";
    setFormState((previous) => ({ ...previous, sex: value }));
  };

  const submitPrediction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formState),
      });

      const payload = await response.json();
      if (!response.ok) {
        setPrediction(null);
        setErrorMessage(
          (payload.errors && payload.errors.join(" ")) ||
            payload.error ||
            "Unable to calculate risk.",
        );
      } else {
        setPrediction(payload as PredictionPayload);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unknown error occurred.",
      );
      setPrediction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const contributionMax = useMemo(() => {
    if (!prediction) return 1;
    return (
      prediction.contributions.reduce(
        (max, item) => Math.max(max, Math.abs(item.contribution)),
        0,
      ) || 1
    );
  }, [prediction]);

  return (
    <div className="min-h-screen bg-slate-950 pb-20 font-sans text-slate-100">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900" />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pt-12 sm:px-8 lg:px-12">
        <header className="rounded-3xl border border-slate-700/60 bg-slate-900/70 p-6 shadow-xl shadow-slate-900/40 backdrop-blur-md sm:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-slate-400">
                Cardiovascular Decision Support
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                STEMI Risk Navigator
              </h1>
              <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
                Lightweight machine-learning triage assistant to estimate the likelihood of an
                acute ST-Elevation Myocardial Infarction (STEMI). Enter clinical markers to obtain a
                probability estimate, key feature drivers, and recommended interventions.
              </p>
            </div>
            <div className="grid gap-3 rounded-2xl border border-slate-700/60 bg-slate-950/70 p-5 text-sm text-slate-300">
              <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                Model snapshot
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Training Cases</p>
                  <p className="text-lg font-semibold text-white">
                    {summary?.trainingSampleCount ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Accuracy</p>
                  <p className="text-lg font-semibold text-white">
                    {summary ? formatPercent(summary.stats.accuracy) : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Recall</p>
                  <p className="text-lg font-semibold text-white">
                    {summary ? formatPercent(summary.stats.recall) : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">AUC</p>
                  <p className="text-lg font-semibold text-white">
                    {summary ? summary.stats.auc.toFixed(2) : "—"}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Prototype model trained on a curated synthetic STEMI dataset. Use alongside clinical judgement.
              </p>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr),minmax(0,0.9fr)]">
          <form
            onSubmit={submitPrediction}
            className="flex flex-col gap-6 rounded-3xl border border-slate-700/60 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/30 backdrop-blur md:p-8"
          >
            <div>
              <h2 className="text-xl font-semibold text-white">
                Patient presentation
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Adjust parameters based on the current case. Tooltips summarise how each feature
                influences the model.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {numberFields.map((field) => {
                const definition = FEATURE_DEFINITIONS.find(
                  (item) => item.id === field.key,
                );
                return (
                  <label
                    key={field.key}
                  >
                    <span className="flex items-center justify-between text-sm font-medium text-slate-200">
                      {field.label}
                      {definition ? (
                        <span className="text-xs font-normal text-slate-500">
                          {definition.description}
                        </span>
                      ) : null}
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={formState[field.key as keyof typeof formState] as number}
                      onChange={handleNumberChange(field.key as keyof typeof formState)}
                      className="mt-2 w-full rounded-xl border border-slate-700/70 bg-slate-950/70 px-4 py-3 text-sm text-white shadow-inner shadow-slate-950 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-500/40"
                      required
                    />
                  </label>
                );
              })}

              <label className="flex flex-col">
                <span className="flex items-center justify-between text-sm font-medium text-slate-200">
                  Sex
                  <span className="text-xs font-normal text-slate-500">
                    Slight male predominance in STEMI incidence.
                  </span>
                </span>
                <select
                  value={formState.sex}
                  onChange={handleSexChange}
                  className="mt-2 w-full rounded-xl border border-slate-700/70 bg-slate-950/70 px-4 py-3 text-sm text-white focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-500/40"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-700/60 bg-slate-950/60 p-4 text-sm">
                <div className="flex flex-col gap-2">
                  <span className="font-medium text-slate-200">Hypotension</span>
                  <button
                    type="button"
                    onClick={handleToggleChange("hasHypotension")}
                    className={classNames(
                      "rounded-xl border px-3 py-2 font-medium transition-colors hover:border-slate-400/70",
                      formState.hasHypotension
                        ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                        : "border-slate-700/70 bg-slate-900 text-slate-300",
                    )}
                  >
                    {formState.hasHypotension ? "Present" : "Absent"}
                  </button>
                  <p className="text-xs text-slate-500">
                    Sudden drop in systolic BP elevates risk of cardiogenic shock.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="font-medium text-slate-200">Diaphoresis</span>
                  <button
                    type="button"
                    onClick={handleToggleChange("hasDiaphoresis")}
                    className={classNames(
                      "rounded-xl border px-3 py-2 font-medium transition-colors hover:border-slate-400/70",
                      formState.hasDiaphoresis
                        ? "border-orange-400/60 bg-orange-500/20 text-orange-200"
                        : "border-slate-700/70 bg-slate-900 text-slate-300",
                    )}
                  >
                    {formState.hasDiaphoresis ? "Present" : "Absent"}
                  </button>
                  <p className="text-xs text-slate-500">
                    Autonomic activation often accompanies transmural ischemia.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/30 transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-cyan-400/60 disabled:cursor-wait disabled:opacity-60"
              >
                {isSubmitting ? "Calculating..." : "Compute STEMI Probability"}
              </button>
              {errorMessage ? (
                <span className="text-sm text-rose-300">{errorMessage}</span>
              ) : null}
            </div>
          </form>

          <aside className="flex flex-col gap-6 rounded-3xl border border-slate-700/60 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/30 backdrop-blur md:p-8">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Risk assessment
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Probabilities update when you submit the form. Feature contributions help explain the ML output.
              </p>
            </div>

            {prediction ? (
              <div className="flex flex-col gap-6">
                <div
                  className={classNames(
                    "relative overflow-hidden rounded-2xl border px-6 py-6 text-slate-900 shadow-lg",
                    riskPalette[prediction.riskLevel].card,
                  )}
                >
                  <div
                    className={classNames(
                      "absolute inset-0 opacity-40",
                      "bg-gradient-to-r",
                      riskPalette[prediction.riskLevel].accent,
                    )}
                  />
                  <div className="relative z-10 flex flex-col gap-3 text-left">
                    <span className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-900/70">
                      {riskPalette[prediction.riskLevel].label}
                    </span>
                    <p className="text-4xl font-semibold">
                      {formatPercent(prediction.probability)}
                    </p>
                    <p className="text-sm text-slate-900/80">
                      {prediction.narrative}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-700/70 bg-slate-950/70 p-5">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Key feature contributions
                  </h3>
                  <ul className="mt-4 flex flex-col gap-3">
                    {prediction.contributions.map((item) => {
                      const magnitude = Math.abs(item.contribution);
                      const barWidth = Math.max(
                        8,
                        (magnitude / contributionMax) * 100,
                      );
                      const isRisk = item.contribution >= 0;
                      return (
                        <li key={item.name} className="space-y-2">
                          <div className="flex items-center justify-between text-sm text-slate-300">
                            <span>{item.displayName}</span>
                            <span
                              className={classNames(
                                "text-xs font-medium",
                                isRisk
                                  ? "text-rose-300"
                                  : "text-emerald-300",
                              )}
                            >
                              {isRisk ? "↑ risk" : "↓ risk"}
                            </span>
                          </div>
                          <div className="relative h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={classNames(
                                "absolute inset-y-0 rounded-full transition-[width]",
                                isRisk
                                  ? "right-0 bg-gradient-to-r from-rose-500/70 to-rose-400"
                                  : "left-0 bg-gradient-to-r from-emerald-400/70 to-emerald-300",
                              )}
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-xs text-slate-500">
                            <span>
                              Input:{" "}
                              <span className="text-slate-300">
                                {item.rawValue}
                              </span>
                            </span>
                            <span>
                              Weight:{" "}
                              <span className="text-slate-300">
                                {item.weight.toFixed(2)}
                              </span>
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-700/70 bg-slate-950/70 p-5">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Suggested actions
                  </h3>
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-300">
                    {prediction.recommendations.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-600/70 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
                <p>No prediction yet. Enter patient data and submit to see results.</p>
              </div>
            )}
          </aside>
        </section>

        <section className="rounded-3xl border border-slate-700/60 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/30 backdrop-blur md:p-8">
          <h2 className="text-xl font-semibold text-white">Feature reference</h2>
          <p className="mt-2 text-sm text-slate-400">
            Overview of the clinical markers used by the logistic regression model. Numeric inputs
            are z-score normalised prior to inference.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {summary?.features.map((feature) => (
              <article
                key={feature.name}
                className="rounded-2xl border border-slate-700/70 bg-slate-950/60 p-4 text-sm"
              >
                <h3 className="text-base font-medium text-white">
                  {feature.name}
                </h3>
                <p className="mt-2 text-slate-400">{feature.description}</p>
                {feature.unit ? (
                  <p className="mt-2 text-xs uppercase tracking-[0.2em] text-slate-500">
                    Unit: {feature.unit}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
