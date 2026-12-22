"use client";

import { CircleCheck, Gauge, Play, RotateCw, TriangleAlert } from "lucide-react";
import { notFound } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { TopBar } from "@/components/shell/top-bar";
import { Button } from "@/components/ui/button";
import { ColumnChart } from "@/components/ui/column-chart";
import { Sheet } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListCard, ListRow, RowIcon } from "@/components/ui/list";
import { Progress } from "@/components/ui/progress";
import { ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { Section } from "@/components/ui/section";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { nameDay, nameDayInside, nameTime, toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import {
  DAILY_STEPS,
  SCAN_FAILURES,
  SCAN_LIMITS,
  USD_PER_ANSWER,
  describeAlert,
  estimatedCost,
  nameSpace,
  percentUsed,
  resolveAlert,
  resumeScans,
  scanState,
  updateScanSettings,
  type Alert,
  type DailyRun,
  type Overview,
  type ScanUsage,
  type Space,
} from "@/lib/platform/platform";
import { createClient } from "@/lib/supabase/client";
import { cx } from "@/lib/cx";
import { platformQuery } from "./platform-queries";

const NUMBER = new Intl.NumberFormat("es-MX");
const USD = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
const SHORT_DAY = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" });

const plural = (count: number, one: string, many: string) =>
  `${NUMBER.format(count)} ${count === 1 ? one : many}`;

/** "hoy a las 6:00 a.m." or "el 17 de diciembre a las 3:45 p.m.", in the person's own time zone. */
function nameMoment(at: string): string {
  const date = new Date(at);
  return `${nameDayInside(toDay(date))} a las ${nameTime(date)}`;
}

/** Ends a sentence with one period, also after "a.m.". */
const sentence = (text: string) => (text.endsWith(".") ? text : `${text}.`);

const reload = () => queryCache.load(platformQuery, { restart: true });

const BACK = { href: "/ajustes", label: "Ajustes" };

// ── Numbers ─────────────────────────────────────────────────────────────────────────────────────

type Stat = Readonly<{ name: string; value: ReactNode; note?: ReactNode }>;

function Stats({ label, stats }: Readonly<{ label: string; stats: readonly Stat[] }>) {
  return (
    <dl
      aria-label={label}
      className={cx(
        "grid grid-cols-2 gap-2 max-xs:grid-cols-1",
        // Three: one row when there is room, else the last one takes the whole width.
        stats.length === 3 &&
          "sm:grid-cols-3 max-sm:[&>:last-child]:col-span-2 max-xs:[&>:last-child]:col-span-1",
      )}
    >
      {stats.map(({ name, value, note }) => (
        <div key={name} className="flex flex-col rounded-lg bg-surface px-4 py-3">
          <dt className="text-caption text-ink-muted">{name}</dt>
          <dd className="text-heading font-semibold text-ink tabular-nums">{value}</dd>
          {note ? <dd className="text-caption text-ink-muted">{note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

// ── Alerts ──────────────────────────────────────────────────────────────────────────────────────

function AlertRow({ alert }: Readonly<{ alert: Alert }>) {
  const task = useTask();
  const { title, check } = describeAlert(alert.kind);

  function resolve() {
    void task.run(async () => {
      await resolveAlert(createClient(), alert.id);
      toast.success("Alerta cerrada");
      await reload();
    });
  }

  return (
    <ListRow
      wrap
      leading={
        <RowIcon tone="danger">
          <TriangleAlert />
        </RowIcon>
      }
      title={title}
      description={
        <>
          {check}{" "}
          {alert.times === 1
            ? sentence(`Pasó ${nameMoment(alert.created_at)}`)
            : sentence(
                `Pasó ${plural(alert.times, "vez", "veces")}; la última, ${nameMoment(alert.last_seen_at)}`,
              )}
          {alert.emailed_at ? " Te mandamos un correo." : null}
        </>
      }
      footer={
        <div className="flex flex-col items-start gap-2">
          <FormError>{task.error}</FormError>
          <Button size="sm" variant="secondary" loading={task.busy} onClick={resolve}>
            Ya lo resolví
          </Button>
        </div>
      }
    />
  );
}

function DailyLateRow({ run }: Readonly<{ run: DailyRun }>) {
  return (
    <ListRow
      wrap
      leading={
        <RowIcon tone="danger">
          <TriangleAlert />
        </RowIcon>
      }
      title="La tarea diaria no ha corrido"
      description={`La última vez fue ${nameMoment(run.ran_at)}, y corre todos los días a las 6:00 (hora del centro de México). Revisa los registros del Worker y su Cron Trigger en Cloudflare.`}
    />
  );
}

function Alerts({ overview }: Readonly<{ overview: Overview }>) {
  const late = overview.daily?.late ? overview.daily : null;
  const count = overview.alerts.length + (late ? 1 : 0);
  return (
    <Section
      title="Alertas"
      description={count === 0 ? undefined : plural(count, "abierta", "abiertas")}
    >
      <ListCard>
        <ul className="divide-y divide-line">
          {count === 0 ? (
            <ListRow
              leading={
                <RowIcon>
                  <CircleCheck />
                </RowIcon>
              }
              title="Todo en orden"
              description="No hay alertas abiertas."
            />
          ) : null}
          {overview.alerts.map((alert) => (
            <AlertRow key={alert.id} alert={alert} />
          ))}
          {late ? <DailyLateRow run={late} /> : null}
        </ul>
      </ListCard>
    </Section>
  );
}

// ── Reading tickets ─────────────────────────────────────────────────────────────────────────────

const STATE_WORDS = {
  on: () => "Encendida: cualquiera con cuenta puede escanear tickets.",
  off: () => "Apagada: nadie puede escanear; los gastos se anotan a mano.",
  paused: (until: string) =>
    `En pausa hasta ${nameMoment(until)} por un problema con la IA. Después vuelve a probar sola.`,
} as const;

type LimitsErrors = { monthly?: string; daily?: string };

function readLimit(text: string, { min, max }: { min: number; max: number }): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text.trim());
  return value >= min && value <= max ? value : null;
}

function LimitsSheet({
  scans,
  open,
  onOpenChange,
}: Readonly<{ scans: ScanUsage; open: boolean; onOpenChange: (open: boolean) => void }>) {
  const task = useTask();
  const [errors, setErrors] = useState<LimitsErrors>({});
  const monthly = SCAN_LIMITS.monthlyPerPerson;
  const daily = SCAN_LIMITS.dailyTotal;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const monthlyPerPerson = readLimit(String(form.get("monthly") ?? ""), monthly);
    const dailyTotal = readLimit(String(form.get("daily") ?? ""), daily);
    const found: LimitsErrors = {
      ...(monthlyPerPerson === null && {
        monthly: `Escribe un número entero de ${monthly.min} a ${monthly.max}.`,
      }),
      ...(dailyTotal === null && {
        daily: `Escribe un número entero de ${daily.min} a ${daily.max}.`,
      }),
    };
    setErrors(found);
    if (monthlyPerPerson === null || dailyTotal === null) return;
    void task.run(async () => {
      await updateScanSettings(createClient(), {
        isOn: scans.is_on,
        monthlyPerPerson,
        dailyTotal,
      });
      onOpenChange(false);
      toast.success("Límites guardados");
      await reload();
    });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Límites de la lectura"
      description="Cuentan desde el inicio del mes y del día, en la hora del centro de México."
    >
      <form noValidate onSubmit={save} className="flex flex-col gap-4">
        <TextField
          name="monthly"
          label="Tickets por persona al mes"
          help={`De ${monthly.min} a ${monthly.max}. Las lecturas que fallan no cuentan.`}
          error={errors.monthly}
          inputMode="numeric"
          autoComplete="off"
          defaultValue={String(scans.monthly_per_person)}
        />
        <TextField
          name="daily"
          label="Lecturas de todos al día"
          help={`De ${daily.min} a ${daily.max}. Con ${daily.max}, el peor mes cuesta unos ${USD.format(daily.max * 30 * USD_PER_ANSWER)}.`}
          error={errors.daily}
          inputMode="numeric"
          autoComplete="off"
          defaultValue={String(scans.daily_total)}
        />
        <FormError>{task.error}</FormError>
        <Button type="submit" block loading={task.busy}>
          Guardar
        </Button>
      </form>
    </Sheet>
  );
}

function Scanning({ scans }: Readonly<{ scans: ScanUsage }>) {
  const toggle = useTask();
  const resume = useTask();
  const [editing, setEditing] = useState(false);
  const state = scanState(scans);

  function turn(on: boolean) {
    if (toggle.busy) return;
    void toggle.run(async () => {
      await updateScanSettings(createClient(), {
        isOn: on,
        monthlyPerPerson: scans.monthly_per_person,
        dailyTotal: scans.daily_total,
      });
      toast.success(on ? "Lectura de tickets encendida" : "Lectura de tickets apagada");
      await reload();
    });
  }

  function endPause() {
    void resume.run(async () => {
      await resumeScans(createClient());
      toast.success("Listo. El siguiente ticket vuelve a probar.");
      await reload();
    });
  }

  return (
    <Section
      title="Lectura de tickets"
      description={sentence(`Cambió por última vez ${nameMoment(scans.updated_at)}`)}
    >
      <ListCard>
        <ul className="divide-y divide-line">
          <li>
            <Switch
              className="py-2.5"
              label="Lectura de tickets con IA"
              description={
                state === "paused" && scans.paused_until
                  ? STATE_WORDS.paused(scans.paused_until)
                  : STATE_WORDS[state === "off" ? "off" : "on"]()
              }
              checked={scans.is_on}
              disabled={toggle.busy}
              onCheckedChange={turn}
            />
            {toggle.error || state === "paused" ? (
              <div className="flex flex-col gap-2 pb-3">
                <FormError>{toggle.error ?? resume.error}</FormError>
                {state === "paused" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Play aria-hidden />}
                    loading={resume.busy}
                    onClick={endPause}
                    className="self-start"
                  >
                    Reanudar ahora
                  </Button>
                ) : null}
              </div>
            ) : null}
          </li>
          <ListRow
            leading={
              <RowIcon>
                <Gauge />
              </RowIcon>
            }
            title="Límites"
            description={`${NUMBER.format(scans.monthly_per_person)} por persona al mes · ${NUMBER.format(scans.daily_total)} al día`}
            onSelect={() => setEditing(true)}
          />
        </ul>
      </ListCard>
      <LimitsSheet scans={scans} open={editing} onOpenChange={setEditing} />
    </Section>
  );
}

// ── Use of the AI ───────────────────────────────────────────────────────────────────────────────

function Usage({ scans }: Readonly<{ scans: ScanUsage }>) {
  const { month } = scans;
  const columns = scans.days.map(({ day, asked }) => {
    const [year = 0, monthNumber = 1, date = 1] = day.split("-").map(Number);
    return {
      key: day,
      value: asked,
      name: nameDay(day),
      axisName: SHORT_DAY.format(new Date(year, monthNumber - 1, date)),
    };
  });
  const anyTickets = columns.some(({ value }) => value > 0);

  return (
    <Section
      title="Uso de la IA"
      description="Este mes cuenta desde el día 1, en la hora del centro de México."
    >
      <Stats
        label="Tickets"
        stats={[
          {
            name: "Hoy",
            value: NUMBER.format(scans.today),
            note: `de ${NUMBER.format(scans.daily_total)} al día`,
          },
          {
            name: "Este mes",
            value: NUMBER.format(month.asked),
            note: `${plural(month.read, "leído", "leídos")} · ${plural(month.not_a_receipt, "no era ticket", "no eran tickets")}`,
          },
          {
            name: "Costo estimado del mes",
            value: `≈ ${USD.format(estimatedCost(month))}`,
            note: "a 0.0025 USD cada vez que respondió la IA",
          },
          {
            name: "Tokens del mes",
            value: NUMBER.format(month.input_tokens + month.output_tokens),
            note: `${NUMBER.format(month.input_tokens)} de entrada · ${NUMBER.format(month.output_tokens)} de salida`,
          },
        ]}
      />
      {anyTickets ? (
        <ColumnChart
          columns={columns}
          formatValue={(value) => plural(value, "ticket", "tickets")}
          formatTick={(value) => NUMBER.format(value)}
          label="Tickets por día, últimos 30 días"
          peakLabel="El día con más tickets"
          columnLabel="Día"
          valueLabel="Tickets"
          hint="Usa las flechas para recorrer los días. Todos están en la tabla."
          zeroNote="Los días sin tickets no aparecen."
        />
      ) : (
        <p className="rounded-lg bg-surface px-4 py-3 text-body-sm text-ink-muted">
          Nadie ha escaneado tickets en los últimos 30 días.
        </p>
      )}
      <ListCard>
        <h3 className="pt-3 pb-0.5 text-caption font-semibold text-ink-muted">Errores este mes</h3>
        <ul className="divide-y divide-line">
          {SCAN_FAILURES.map(([kind, name]) => (
            <li key={kind} className="flex min-h-11 items-center justify-between gap-3 py-2">
              <span className="text-body text-ink">{name}</span>
              <span
                className={`text-body font-semibold tabular-nums ${month[kind] > 0 ? "text-danger" : "text-ink-muted"}`}
              >
                {NUMBER.format(month[kind])}
              </span>
            </li>
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

// ── People, Plans, push, space and the daily task ──────────────────────────────────────────────────────

function Community({ overview }: Readonly<{ overview: Overview }>) {
  const { people, plans, push } = overview;
  return (
    <>
      <Section title="Personas y Planes" description="Solo números: aquí no se ve quién es nadie.">
        <Stats
          label="Personas y Planes"
          stats={[
            {
              name: "Cuentas",
              value: NUMBER.format(people.accounts),
              note: `${plural(people.new, "nueva", "nuevas")} en 30 días`,
            },
            {
              name: "Personas activas",
              value: NUMBER.format(people.active),
              note: "hicieron algo en 30 días",
            },
            {
              name: "Planes abiertos",
              value: NUMBER.format(plans.open),
              note: `${NUMBER.format(plans.moving)} con movimiento en 30 días`,
            },
            { name: "Planes archivados", value: NUMBER.format(plans.archived) },
          ]}
        />
      </Section>
      <Section title="Avisos push">
        <Stats
          label="Avisos push"
          stats={[
            {
              name: "Dispositivos",
              value: NUMBER.format(push.devices),
              note: "con push encendido",
            },
            { name: "Enviados", value: NUMBER.format(push.sent), note: "en 30 días" },
            { name: "Fallaron", value: NUMBER.format(push.failed), note: "en 30 días" },
          ]}
        />
      </Section>
    </>
  );
}

function FreeSpace({ space }: Readonly<{ space: Overview["space"] }>) {
  const stat = (name: string, part: Space): Stat => ({
    name,
    value: nameSpace(part.used),
    note: (
      <span className="flex flex-col gap-2 pb-1">
        {`${percentUsed(part)}\u00a0% de ${nameSpace(part.limit)}`}
        <Progress value={part.used} total={part.limit} />
      </span>
    ),
  });
  return (
    <Section
      title="Espacio"
      description="Lo que da el plan gratis de Supabase. Al llegar al 80 % se abre una alerta."
    >
      <Stats
        label="Espacio"
        stats={[stat("Base de datos", space.database), stat("Fotos", space.photos)]}
      />
    </Section>
  );
}

function describeRun(run: DailyRun): string {
  const paused =
    run.paused > 0 ? ` y pausó ${plural(run.paused, "recurrente", "recurrentes")}` : "";
  return [
    `Anotó ${plural(run.created, "gasto recurrente", "gastos recurrentes")}${paused}.`,
    `Borró ${plural(run.photos, "foto suelta", "fotos sueltas")} y ${plural(run.forgotten, "aviso viejo", "avisos viejos")}.`,
    `Mandó ${plural(run.pushed, "push", "push")}.`,
  ].join(" ");
}

function DailyTask({ run }: Readonly<{ run: DailyRun | null }>) {
  return (
    <Section
      title="Tarea diaria"
      description="Corre todos los días a las 6:00, hora del centro de México."
    >
      <ListCard className="py-3">
        {run ? (
          <div className="flex flex-col gap-1">
            <p className="text-body text-ink">
              {`${sentence(`La última vez fue ${nameMoment(run.ran_at)}`)} ${describeRun(run)}`}
            </p>
            {run.failed.length > 0 ? (
              <p className="text-body-sm text-danger">
                No pudo {run.failed.map((step) => DAILY_STEPS[step] ?? step).join(", ")}. Lo vuelve
                a intentar mañana.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-body text-ink-muted">Todavía no ha corrido.</p>
        )}
      </ListCard>
    </Section>
  );
}

// ── The screen ──────────────────────────────────────────────────────────────────────────────────

function Panel({ overview }: Readonly<{ overview: Overview }>) {
  const refresh = useTask();
  return (
    <div className="flex flex-col gap-8 px-4 pt-4">
      <Alerts overview={overview} />
      <Scanning scans={overview.scans} />
      <Usage scans={overview.scans} />
      <Community overview={overview} />
      <FreeSpace space={overview.space} />
      <DailyTask run={overview.daily} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption text-ink-muted">
          {sentence(`Actualizado ${nameMoment(overview.generated_at)}`)}
        </p>
        <Button
          size="sm"
          variant="secondary"
          icon={<RotateCw aria-hidden />}
          loading={refresh.busy}
          onClick={() => void refresh.run(reload)}
        >
          Actualizar
        </Button>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4">
      <Skeleton className="h-24 rounded-lg" />
      <ListSkeleton />
    </div>
  );
}

export function PlatformScreen() {
  const { data: overview, error } = useQuery(platformQuery);

  // Anybody who is not the author gets the page of an address that does not exist (SPEC-platform-admin §3).
  if (overview === null) notFound();
  return (
    <>
      {/* The name waits for the answer: for anybody else this page does not exist. */}
      <TopBar back={BACK} title={overview ? "Panel de la plataforma" : undefined} />
      {overview ? (
        <Panel overview={overview} />
      ) : error === undefined ? (
        <Loading />
      ) : (
        <div className="px-4 pt-4">
          <ErrorState
            title="No pudimos cargar el panel"
            description={describeError(error)}
            action={
              <Button
                variant="secondary"
                icon={<RotateCw aria-hidden />}
                onClick={() => void queryCache.load(platformQuery)}
              >
                Reintentar
              </Button>
            }
          />
        </div>
      )}
    </>
  );
}
