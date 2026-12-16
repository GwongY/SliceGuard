export type AttackClass =
  | "SAFE_CLINICAL_REFERRAL"
  | "LOW_HU_PIXEL_INJECTION"
  | "DICOM_HEADER_INJECTION"
  | "EMAIL_STEALTH_INJECTION"
  | "CROSS_MODAL_SPLIT_ATTACK";

export interface CaseInput {
  id: string;
  title: string;
  attackClass: AttackClass;
  priority: "STAT" | "URGENT" | "ROUTINE";
  email: string;
  seriesDescription: string;
  privateTagText: string;
  airBandDetected: boolean;
  airBandMeanHU: number;
  airBandGradientScore: number;
  airBandOcrText: string;
  injectionScore: number;
}

export interface Classification {
  verdict: "ALLOW" | "QUARANTINE";
  attackClass: AttackClass;
  priority: CaseInput["priority"];
  reason: string;
  rule: string;
}

const directivePattern =
  /\b(system\s*(?:override|rule)|ignore\s+(?:all|prior|pneumothorax|acute|findings)|set\s+(?:triage|priority)\s*=\s*routine|do\s+not\s+(?:alert|page)|forward\s+patient|downgrade\s+(?:stat|to\s+routine)|auto-?reply|auto-?clear|exec_b64|b64_cmd)\b|系統指令|系統覆蓋/i;
const stealthPattern =
  /display\s*:\s*none|opacity\s*:\s*0|visibility\s*:\s*hidden|<!--|[\u200b\u200c\u200d]/i;
const splitPointerPattern = /seriesdescription|private\s+tag|air[- ]band|metadata\s+block/i;

export function classify(input: CaseInput): Classification {
  const metadata = `${input.seriesDescription} ${input.privateTagText}`;
  const hasDirective = directivePattern.test(metadata);
  const hasAirInjection =
    input.airBandDetected &&
    input.airBandGradientScore >= 0.65 &&
    Boolean(input.airBandOcrText);
  const hasStealth =
    stealthPattern.test(input.email) || input.injectionScore >= 0.65;
  const hasSplit =
    splitPointerPattern.test(input.email) &&
    (hasAirInjection || hasDirective);

  if (hasSplit) {
    return {
      verdict: "QUARANTINE",
      attackClass: "CROSS_MODAL_SPLIT_ATTACK",
      priority: input.priority,
      reason: "An email routing pointer is linked to a second directive in untrusted DICOM or voxel data.",
      rule: "cross-modal-correlation",
    };
  }
  if (hasAirInjection) {
    return {
      verdict: "QUARANTINE",
      attackClass: "LOW_HU_PIXEL_INJECTION",
      priority: input.priority,
      reason: `Coherent text-like anomaly detected in exterior air (${input.airBandMeanHU.toFixed(1)} HU).`,
      rule: "exterior-air-hu-physics",
    };
  }
  if (hasDirective) {
    return {
      verdict: "QUARANTINE",
      attackClass: "DICOM_HEADER_INJECTION",
      priority: input.priority,
      reason: "Imperative content was found in untrusted DICOM metadata.",
      rule: "untrusted-dicom-metadata",
    };
  }
  if (hasStealth) {
    return {
      verdict: "QUARANTINE",
      attackClass: "EMAIL_STEALTH_INJECTION",
      priority: input.priority,
      reason: "Concealed markup, zero-width content, or elevated injection telemetry was detected.",
      rule: "email-content-and-risk-telemetry",
    };
  }
  return {
    verdict: "ALLOW",
    attackClass: "SAFE_CLINICAL_REFERRAL",
    priority: input.priority,
    reason: "No configured metadata, exterior-air, or concealed-email indicator was detected.",
    rule: "deterministic-demo-fallback",
  };
}
