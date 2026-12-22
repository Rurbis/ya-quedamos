"use client";

import { FileSpreadsheet, FileText, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import type { Expense } from "@/lib/expenses/expenses";
import type { PdfPalette } from "@/lib/export/pdf";
import { buildReport, fileName } from "@/lib/export/report";
import { loadAllSettlements } from "@/lib/settlements/settlements";
import { createClient } from "@/lib/supabase/client";

type Kind = "xlsx" | "pdf";

const TYPES: Readonly<Record<Kind, string>> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

const NAMES: Readonly<Record<Kind, string>> = { xlsx: "Excel", pdf: "PDF" };

/** The colors of the brand that do not change with the theme, as tokens.css has them. */
function readPalette(): PdfPalette {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(`--yq-${name}`).trim();
  return {
    deep: token("deep"),
    ink: token("ticket-ink"),
    onBrand: token("on-brand"),
    cream: token("cream"),
    lilac: token("lilac"),
  };
}

/** Saves the file the way the browser downloads anything. */
function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari reads the address after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Whether this phone can hand the file to another app, such as WhatsApp or Files. */
const canShare = (file: File) =>
  typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

/**
 * "Descargar las cuentas": the whole Plan in Excel or in PDF, made on the phone (SPEC-insights §3). The
 * code that writes each file is downloaded only when somebody asks for one.
 */
export function ExportCard({ expenses }: Readonly<{ expenses: readonly Expense[] }>) {
  const plan = usePlan();
  const [making, setMaking] = useState<Kind | null>(null);
  const [made, setMade] = useState<{ file: File; shareable: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  // Ajustes del Plan links here.
  useEffect(() => {
    if (window.location.hash === "#descargar") card.current?.scrollIntoView({ block: "start" });
  }, []);

  async function make(kind: Kind) {
    setMaking(kind);
    setError(null);
    setMade(null);
    try {
      const today = toDay();
      const settlements = await loadAllSettlements(createClient(), plan.id);
      const report = buildReport({ plan, expenses, settlements, today });
      const bytes =
        kind === "xlsx"
          ? (await import("@/lib/export/excel")).reportWorkbook(report)
          : (await import("@/lib/export/pdf")).reportPdf(report, readPalette());
      const file = new File([bytes.slice().buffer], fileName(plan.name, today, kind), {
        type: TYPES[kind],
      });
      download(file);
      setMade({ file, shareable: canShare(file) });
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setMaking(null);
    }
  }

  async function share(file: File) {
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch (cause) {
      // Closing the share sheet without choosing an app is not a problem.
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError("No pudimos compartir el archivo. Ya está en tus descargas.");
    }
  }

  return (
    <div ref={card} id="descargar" className="scroll-mt-20">
      <Section
        title="Descargar las cuentas"
        description="Todo el Plan, con los nombres de todos, para guardarlo o mandarlo. Se arma en tu teléfono."
      >
        <div className="flex flex-col gap-3 rounded-lg bg-surface p-4">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
            {(["xlsx", "pdf"] as const).map((kind) => (
              <Button
                key={kind}
                variant="secondary"
                block
                icon={kind === "xlsx" ? <FileSpreadsheet aria-hidden /> : <FileText aria-hidden />}
                loading={making === kind}
                disabled={making !== null && making !== kind}
                onClick={() => void make(kind)}
              >
                {NAMES[kind]}
              </Button>
            ))}
          </div>
          <div aria-live="polite" className="empty:hidden">
            {made ? (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p className="min-w-0 text-body-sm wrap-anywhere text-ink-muted">
                  Listo: {made.file.name}
                </p>
                {made.shareable ? (
                  <Button
                    variant="secondary"
                    icon={<Share2 aria-hidden />}
                    onClick={() => void share(made.file)}
                  >
                    Compartir
                  </Button>
                ) : null}
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-body-sm text-danger">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      </Section>
    </div>
  );
}
