import { NextResponse } from "next/server";
import { FEATURE_DEFINITIONS } from "@/lib/features";
import {
  getModelSummary,
  predictStemIRisk,
  type PatientInput,
} from "@/lib/model";

const RECOMMENDATIONS: Record<
  "low" | "moderate" | "high" | "critical",
  string[]
> = {
  low: [
    "Continue observation and symptom monitoring.",
    "Repeat ECG if pain persists or recurs.",
    "Trend troponin to rule out evolving injury.",
  ],
  moderate: [
    "Repeat 12-lead ECG within 15 minutes.",
    "Trend high-sensitivity troponin at 1-3 hour intervals.",
    "Consult cardiology if symptoms or ECG evolve.",
  ],
  high: [
    "Activate cardiology consult pathway.",
    "Prepare antiplatelet/antithrombotic therapy per protocol.",
    "Arrange emergent imaging or cath lab readiness.",
  ],
  critical: [
    "Activate STEMI alert and cath lab immediately.",
    "Initiate dual antiplatelet therapy and anticoagulation per ACLS.",
    "Stabilise haemodynamics and prepare for urgent reperfusion.",
  ],
};

const parseBoolean = (value: unknown) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return ["true", "1", "yes", "y"].includes(value.toLowerCase());
  }
  if (typeof value === "number") {
    return value === 1;
  }
  return false;
};

const parseNumber = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
};

const sanitiseInput = (payload: Record<string, unknown>): PatientInput => {
  const sex =
    payload.sex === "female" || payload.sex === "male" ? payload.sex : "male";
  return {
    age: parseNumber(payload.age),
    sex,
    systolicBp: parseNumber(payload.systolicBp),
    heartRate: parseNumber(payload.heartRate),
    stElevation: parseNumber(payload.stElevation),
    troponin: parseNumber(payload.troponin),
    chestPainMinutes: parseNumber(payload.chestPainMinutes),
    riskFactors: parseNumber(payload.riskFactors),
    hasHypotension: parseBoolean(payload.hasHypotension),
    hasDiaphoresis: parseBoolean(payload.hasDiaphoresis),
  };
};

const validateInput = (input: PatientInput) => {
  const errors: string[] = [];
  if (!Number.isFinite(input.age) || input.age <= 0) {
    errors.push("Age must be a positive number.");
  }
  if (!Number.isFinite(input.systolicBp) || input.systolicBp <= 0) {
    errors.push("Systolic blood pressure must be a positive number.");
  }
  if (!Number.isFinite(input.heartRate) || input.heartRate <= 0) {
    errors.push("Heart rate must be a positive number.");
  }
  if (!Number.isFinite(input.stElevation) || input.stElevation < 0) {
    errors.push("ST elevation must be zero or greater.");
  }
  if (!Number.isFinite(input.troponin) || input.troponin < 0) {
    errors.push("Troponin must be zero or greater.");
  }
  if (
    !Number.isFinite(input.chestPainMinutes) ||
    input.chestPainMinutes < 0
  ) {
    errors.push("Chest pain duration must be zero or greater.");
  }
  if (!Number.isFinite(input.riskFactors) || input.riskFactors < 0) {
    errors.push("Risk factors count must be zero or greater.");
  }
  return errors;
};

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const candidate = sanitiseInput(payload);
    const errors = validateInput(candidate);

    if (errors.length > 0) {
      return NextResponse.json(
        { errors },
        {
          status: 400,
        },
      );
    }

    const result = predictStemIRisk(candidate);
    const contributions = result.contributions
      .map((item) => ({
        ...item,
        displayName:
          FEATURE_DEFINITIONS.find((feature) => feature.id === item.name)
            ?.label ?? item.name,
      }))
      .sort(
        (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
      )
      .slice(0, 5);

    return NextResponse.json({
      probability: result.probability,
      riskLevel: result.riskLevel,
      narrative: result.narrative,
      contributions,
      recommendations: RECOMMENDATIONS[result.riskLevel],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown server error";
    return NextResponse.json(
      {
        error: "Unable to process request.",
        details: message,
      },
      {
        status: 500,
      },
    );
  }
}

export async function GET() {
  const summary = getModelSummary();
  return NextResponse.json({
    model: {
      trainingSampleCount: summary.trainingSampleCount,
      stats: summary.stats,
      features: FEATURE_DEFINITIONS.map((feature) => ({
        name: feature.label,
        description: feature.description,
        unit: feature.unit ?? null,
      })),
    },
  });
}
