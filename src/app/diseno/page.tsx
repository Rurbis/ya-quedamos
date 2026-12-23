import {
  BedDouble,
  Car,
  ChartPie,
  Inbox,
  Plus,
  RotateCcwClock,
  ScanLine,
  Trash2,
  UserPlus,
  Utensils,
  X,
} from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { TicketPanel, type TicketMood } from "@/components/brand/ticket";
import { Wordmark } from "@/components/brand/wordmark";
import { BalanceCard } from "@/components/plan/balance-card";
import { PlanCard } from "@/components/plan/plan-card";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Amount, RollingAmount, RowAmount, type AmountTone } from "@/components/ui/amount";
import { Avatar, AvatarGroup, MemberStatusList } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { CategoryIcon, ListCard, ListRow, ListSection } from "@/components/ui/list";
import { Pill } from "@/components/ui/pill";
import { EmptyState, ListSkeleton } from "@/components/ui/screen-states";
import { ChipGroup, SegmentedControl } from "@/components/ui/segmented-control";
import { Shortcut, ShortcutRow } from "@/components/ui/shortcut";
import { StatusBadge } from "@/components/ui/status-badge";
import { Switch } from "@/components/ui/switch";
import { TextLink } from "@/components/ui/text-link";
import { Tabs } from "@/components/ui/tabs";
import { PLAN_TONES, planTone } from "@/lib/plans/plan-tone";
import {
  CelebrationDemo,
  ConfirmDemo,
  EntranceDemo,
  LoadingButtonDemo,
  MoneyFieldDemo,
  RetryDemo,
  RollingAmountDemo,
  SheetDemo,
  ToastDemo,
} from "./demos";

// Internal catalog of the design system (SPEC-design-system §5). Kept out of search engines.
export const metadata: Metadata = {
  title: "Sistema de diseño · Ya Quedamos",
  robots: { index: false, follow: false },
};

function Section({
  title,
  bare = false,
  children,
}: Readonly<{ title: string; bare?: boolean; children: ReactNode }>) {
  const id = `${title.toLowerCase().replace(/\s+/g, "-")}-title`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-title text-ink">
        {title}
      </h2>
      {bare ? (
        children
      ) : (
        <div className="flex flex-col gap-5 rounded-lg bg-surface p-4">{children}</div>
      )}
    </section>
  );
}

/** What the cards of the Plans say, one for each color. */
const FACTS = [
  { name: "Viaje a la playa", emoji: "🏖️", amountMinor: 125_000, settledCount: 3, memberCount: 6 },
  { name: "Depa", emoji: "🏠", amountMinor: -64_000, settledCount: 1, memberCount: 3 },
  {
    name: "Cena de cumpleaños de Mariana Ochoa",
    emoji: "🍝",
    amountMinor: 0,
    settledCount: 5,
    memberCount: 5,
  },
  { name: "Concierto", emoji: "🎸", amountMinor: 1_234_567_89, settledCount: 0, memberCount: 9 },
  { name: "Oaxaca", emoji: "🌮", amountMinor: -18_050, settledCount: 2, memberCount: 4 },
  { name: "Oficina", emoji: "☕", amountMinor: 9_000, settledCount: 4, memberCount: 5 },
];
const IDS = Array.from({ length: 60 }, (_, index) => `catalogo-${index}`);
const CARDS = PLAN_TONES.flatMap((tone, index) => {
  const facts = FACTS[index];
  const id = IDS.find((candidate) => planTone(candidate) === tone);
  return facts && id ? [{ id, ...facts }] : [];
});

const MEMBERS = [
  { name: "Ana García", colorIndex: 0 },
  { name: "Luis Pérez", colorIndex: 1 },
  { name: "Sofía Ruiz", colorIndex: 2 },
  { name: "Diego Mora", colorIndex: 3 },
  { name: "Mariana Ochoa", colorIndex: 4 },
  { name: "Óscar Núñez", colorIndex: 5 },
] as const;

const STATUSES = MEMBERS.map((member, index) => ({ ...member, settled: index % 2 === 0 }));

const MOODS: readonly { mood: TicketMood; label: string }[] = [
  { mood: "owes", label: "Debes" },
  { mood: "calm", label: "Faltan pagos" },
  { mood: "almost", label: "Falta uno" },
  { mood: "settled", label: "¡Ya quedaron!" },
];

const BALANCES: readonly { label: string; amountMinor: number; tone: AmountTone }[] = [
  { label: "Debes", amountMinor: -48_050, tone: "negative" },
  { label: "Saldo del Plan", amountMinor: 0, tone: "brand" },
  { label: "Cifra larga", amountMinor: 9_876_543_210_99, tone: "brand" },
];

function Row({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export default function DesignCatalogPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-8">
      <header className="flex flex-col gap-5">
        <LogoMark className="size-8 text-brand-ink" />
        <div className="flex flex-col gap-2">
          <h1 className="text-display text-ink">Sistema de diseño</h1>
          <p className="text-body text-ink-muted">
            Cada pieza de Ya Quedamos, en claro y en oscuro. Esta página no aparece en buscadores.
          </p>
          <p className="text-body text-ink-muted">
            Para verlas juntas, abre{" "}
            <TextLink href="/diseno/planes">los Planes de ejemplo</TextLink> o entra directo a{" "}
            <TextLink href="/diseno/plan">Viaje a la playa</TextLink>.
          </p>
        </div>
        <ThemeSwitcher />
      </header>

      <Section title="Marca" bare>
        <div className="flex flex-wrap items-center justify-center gap-4 rounded-lg bg-brand px-4 py-9 text-cream">
          <LogoMark className="size-16" />
          <Wordmark className="text-[min(2.375rem,14vw)] leading-tight" />
        </div>
        <ul className="grid gap-3 xs:grid-cols-2 sm:grid-cols-4">
          {MOODS.map(({ mood, label }) => (
            <li key={mood} className="rounded-lg bg-surface p-1.5 text-center">
              <TicketPanel mood={mood} className="h-32 rounded-[1.4375rem]" />
              <p className="pt-2.5 pb-2 text-label text-ink">{label}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Tarjeta principal y entrada" bare>
        <EntranceDemo />
      </Section>

      <Section title="Tarjetas de un Plan" bare>
        <ul className="grid grid-cols-1 gap-3">
          {CARDS.map((card) => (
            <li key={card.id}>
              <PlanCard href="/diseno/planes" currency="MXN" {...card} />
            </li>
          ))}
        </ul>
        <BalanceCard
          planId="catalogo-saldo"
          amountMinor={-64_000}
          currency="MXN"
          missingPayments={3}
          members={STATUSES}
        />
      </Section>

      <Section title="Accesos" bare>
        <ShortcutRow>
          <Shortcut icon={<ScanLine />} label="Escanear" />
          <Shortcut icon={<UserPlus />} label="Invitar" />
          <Shortcut icon={<ChartPie />} label="Gráficas" />
          <Shortcut icon={<RotateCcwClock />} label="Actividad" />
        </ShortcutRow>
        <Row>
          <Pill icon="🏖️">Viaje a la playa</Pill>
          <Pill tone="brand">Faltan 2 pagos</Pill>
        </Row>
      </Section>

      <Section title="Botones">
        <Row>
          <Button>Registrar pago</Button>
          <Button variant="secondary">Ver saldos</Button>
          <Button variant="quiet">Cancelar</Button>
          <Button variant="danger" icon={<Trash2 aria-hidden />}>
            Eliminar gasto
          </Button>
        </Row>
        <Row>
          <Button icon={<Plus aria-hidden />}>Agregar gasto</Button>
          <Button disabled>Sin cambios</Button>
          <IconButton label="Cerrar" icon={<X aria-hidden />} />
          <IconButton label="Agregar gasto" variant="primary" icon={<Plus aria-hidden />} />
          <Button size="sm">Confirmar</Button>
        </Row>
        <LoadingButtonDemo />
        <Button block>Guardar y cerrar</Button>
      </Section>

      <Section title="Enlaces">
        <p className="text-body text-ink">
          Al registrarte aceptas el <TextLink href="/diseno">aviso de privacidad</TextLink> y los
          términos de uso.
        </p>
      </Section>

      <Section title="Campos">
        <TextField label="Nombre del Plan" placeholder="Viaje a Oaxaca" />
        <TextField
          label="Correo"
          type="email"
          autoComplete="email"
          defaultValue="ana@"
          error="Revisa el correo: le falta el dominio, por ejemplo ana@correo.com"
        />
        <MoneyFieldDemo currency="MXN" />
        <MoneyFieldDemo currency="USD" />
        <TextAreaField label="Nota" help="Solo la ven los miembros del Plan." />
        <SelectField label="Categoría" defaultValue="food">
          <option value="food">Comida</option>
          <option value="transport">Transporte</option>
          <option value="lodging">Hospedaje</option>
          <option value="other">Otro</option>
        </SelectField>
        <TextField
          label="Moneda"
          value="MXN"
          disabled
          help="No se puede cambiar después del primer gasto."
        />
      </Section>

      <Section title="Casillas e interruptores">
        <Checkbox label="Dividir en partes iguales" defaultChecked />
        <Checkbox label="Incluirme en este gasto" />
        <Switch
          label="Avisos por correo"
          description="Te escribimos cuando alguien te registra un pago."
          defaultChecked
        />
        <Switch label="Mostrar centavos" />
        <Switch label="Modo de prueba" disabled />
      </Section>

      <Section title="Avatares">
        <Row>
          {MEMBERS.map((member) => (
            <Avatar key={member.name} {...member} />
          ))}
        </Row>
        <Row>
          <Avatar name="Ana García" colorIndex={0} photoUrl="/diseno/foto-ejemplo.svg" />
          <Avatar name="Pepe Invitado" colorIndex={1} pending />
          <Avatar name="Luis Pérez" colorIndex={1} size="sm" />
          <Avatar name="Luis Pérez" colorIndex={1} size="lg" />
          <AvatarGroup members={MEMBERS} />
        </Row>
        <MemberStatusList members={STATUSES} />
      </Section>

      <Section title="Montos">
        <RollingAmountDemo />
        {BALANCES.map(({ label, amountMinor, tone }) => (
          <div key={label} className="@container flex flex-col gap-1">
            <span className="text-body-sm text-ink-muted">{label}</span>
            <RollingAmount amountMinor={amountMinor} currency="MXN" tone={tone} />
          </div>
        ))}
        <Row>
          <Amount amountMinor={1_999} currency="USD" />
          <Amount amountMinor={-23_050} currency="MXN" signed />
          <StatusBadge status="awaiting" />
          <StatusBadge status="confirmed" />
          <StatusBadge status="pending" />
        </Row>
      </Section>

      <Section title="Listas" bare>
        <ListCard>
          <ListSection title="Hoy">
            <ListRow
              href="/diseno"
              leading={<CategoryIcon color="orange" icon={<Utensils />} />}
              title="Tacos al pastor"
              description="Pagó Ana · $480.00"
              trailing={
                <RowAmount label="debes" amountMinor={12_000} currency="MXN" tone="negative" />
              }
            />
            <ListRow
              href="/diseno"
              leading={<CategoryIcon color="blue" icon={<Car />} />}
              title="Gasolina"
              description="Pagaste tú · $600.00"
              trailing={
                <RowAmount label="prestaste" amountMinor={30_000} currency="MXN" tone="positive" />
              }
            />
          </ListSection>
          <ListSection title="Ayer">
            <ListRow
              href="/diseno"
              leading={<CategoryIcon color="purple" icon={<BedDouble />} />}
              title="Hospedaje en la casa de la playa de Puerto Escondido, dos noches"
              description="Pagó Mariana Ochoa · $12,450.00"
              trailing={
                <RowAmount label="no participas" amountMinor={0} currency="MXN" tone="muted" />
              }
            />
          </ListSection>
        </ListCard>
        <ListSkeleton rows={3} label="Cargando gastos" />
      </Section>

      <Section title="Estados de pantalla" bare>
        <EmptyState
          ticket="calm"
          title="Todavía no tienes Planes"
          description="Crea uno para un viaje, la casa o una salida, e invita a tus amigos."
        />
        <EmptyState
          icon={<Inbox />}
          title="Todavía no hay gastos"
          description="Agrega el primero y Ya Quedamos hará las cuentas por ustedes."
          action={<Button icon={<Plus aria-hidden />}>Agregar gasto</Button>}
        />
        <div className="rounded-lg bg-surface">
          <RetryDemo />
        </div>
      </Section>

      <Section title="Pestañas" bare>
        <Tabs
          label="Secciones del Plan"
          tabs={[
            {
              id: "expenses",
              label: "Gastos",
              content: <p className="text-body text-ink-muted">La lista de gastos va aquí.</p>,
            },
            {
              id: "balances",
              label: "Saldos",
              content: <p className="text-body text-ink-muted">Quién le debe a quién.</p>,
            },
            {
              id: "activity",
              label: "Actividad",
              content: <p className="text-body text-ink-muted">Lo último que pasó en el Plan.</p>,
            },
            {
              id: "stats",
              label: "Estadísticas",
              content: <p className="text-body text-ink-muted">En qué se fue el dinero.</p>,
            },
          ]}
        />
      </Section>

      <Section title="Celebración">
        <CelebrationDemo />
      </Section>

      <Section title="Capas">
        <Row>
          <SheetDemo />
          <ConfirmDemo />
        </Row>
        <ToastDemo />
      </Section>

      <Section title="Opciones">
        <SegmentedControl
          legend="Cómo dividir"
          name="split"
          defaultValue="equal"
          options={[
            { value: "equal", label: "Iguales" },
            { value: "amounts", label: "Montos" },
            { value: "percent", label: "Porcentajes" },
          ]}
        />
        <ChipGroup
          legend="Categoría"
          name="category"
          defaultValue="food"
          options={[
            { value: "food", label: "Comida", icon: <Utensils aria-hidden /> },
            { value: "transport", label: "Transporte", icon: <Car aria-hidden /> },
            { value: "lodging", label: "Hospedaje", icon: <BedDouble aria-hidden /> },
            { value: "other", label: "Otra cosa", icon: <Inbox aria-hidden /> },
          ]}
        />
      </Section>
    </main>
  );
}
