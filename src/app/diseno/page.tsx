import { BedDouble, Car, Inbox, Plus, Trash2, Utensils, X } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Amount, RowAmount } from "@/components/ui/amount";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { CategoryIcon, ListRow, ListSection } from "@/components/ui/list";
import { EmptyState, ListSkeleton } from "@/components/ui/screen-states";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusBadge } from "@/components/ui/status-badge";
import { Switch } from "@/components/ui/switch";
import { TextLink } from "@/components/ui/text-link";
import { Tabs } from "@/components/ui/tabs";
import {
  CelebrationDemo,
  ConfirmDemo,
  LoadingButtonDemo,
  MoneyFieldDemo,
  RetryDemo,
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
      <h2 id={id} className="text-heading text-ink">
        {title}
      </h2>
      {bare ? (
        children
      ) : (
        <div className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-4 shadow-card">
          {children}
        </div>
      )}
    </section>
  );
}

const MEMBERS = [
  { name: "Ana García", colorIndex: 0 },
  { name: "Luis Pérez", colorIndex: 1 },
  { name: "Sofía Ruiz", colorIndex: 2 },
  { name: "Diego Mora", colorIndex: 3 },
  { name: "Mariana Ochoa", colorIndex: 4 },
  { name: "Óscar Núñez", colorIndex: 5 },
] as const;

function Row({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export default function DesignCatalogPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-title text-ink">Sistema de diseño</h1>
          <p className="text-body text-ink-muted">
            Cada pieza de Ya Quedamos, en claro y en oscuro. Esta página no aparece en buscadores.
          </p>
          <p className="text-body text-ink-muted">
            <TextLink href="/diseno/plan">Ver la pantalla de un Plan</TextLink> con la barra de
            abajo, el botón “+” y la celebración.
          </p>
        </div>
        <ThemeSwitcher />
      </header>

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
      </Section>

      <Section title="Montos">
        <div className="flex flex-col gap-1">
          <span className="text-body-sm text-ink-muted">Te deben</span>
          <Amount amountMinor={125_000} currency="MXN" tone="positive" size="display" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-body-sm text-ink-muted">Debes</span>
          <Amount amountMinor={-48_050} currency="MXN" tone="negative" size="display" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-body-sm text-ink-muted">Están a mano</span>
          <Amount amountMinor={0} currency="MXN" tone="muted" size="display" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-body-sm text-ink-muted">Cifra larga</span>
          <Amount amountMinor={9_876_543_210_99} currency="MXN" tone="positive" size="display" />
        </div>
        <Row>
          <Amount amountMinor={1_999} currency="USD" />
          <Amount amountMinor={-23_050} currency="MXN" signed />
          <StatusBadge status="awaiting" />
          <StatusBadge status="confirmed" />
          <StatusBadge status="pending" />
        </Row>
      </Section>

      <Section title="Listas" bare>
        <div>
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
        </div>
        <ListSkeleton rows={3} label="Cargando gastos" />
      </Section>

      <Section title="Estados de pantalla">
        <EmptyState
          icon={<Inbox />}
          title="Todavía no hay gastos"
          description="Agrega el primero y Ya Quedamos hará las cuentas por ustedes."
          action={<Button icon={<Plus aria-hidden />}>Agregar gasto</Button>}
        />
        <RetryDemo />
      </Section>

      <Section title="Pestañas">
        <Tabs
          label="Secciones del Plan"
          tabs={[
            {
              id: "expenses",
              label: "Gastos",
              content: <p className="pt-4 text-body text-ink-muted">La lista de gastos va aquí.</p>,
            },
            {
              id: "balances",
              label: "Saldos",
              content: <p className="pt-4 text-body text-ink-muted">Quién le debe a quién.</p>,
            },
            {
              id: "activity",
              label: "Actividad",
              content: (
                <p className="pt-4 text-body text-ink-muted">Lo último que pasó en el Plan.</p>
              ),
            },
            {
              id: "stats",
              label: "Estadísticas",
              content: <p className="pt-4 text-body text-ink-muted">En qué se fue el dinero.</p>,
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
      </Section>
    </main>
  );
}
