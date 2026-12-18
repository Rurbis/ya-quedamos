import { Plus, Trash2, X } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { TextLink } from "@/components/ui/text-link";
import { LoadingButtonDemo, MoneyFieldDemo } from "./demos";

// Internal catalog of the design system (SPEC-design-system §5). Kept out of search engines.
export const metadata: Metadata = {
  title: "Sistema de diseño · Ya Quedamos",
  robots: { index: false, follow: false },
};

function Section({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section aria-labelledby={`${title}-title`} className="flex flex-col gap-3">
      <h2 id={`${title}-title`} className="text-heading text-ink">
        {title}
      </h2>
      <div className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-4 shadow-card">
        {children}
      </div>
    </section>
  );
}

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
