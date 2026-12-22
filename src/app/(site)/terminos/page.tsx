import type { Metadata } from "next";
import { ContactEmail } from "@/components/legal/contact-lines";
import { Clause, LegalPage } from "@/components/legal/legal-page";
import { TextLink } from "@/components/ui/text-link";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/landing/legal-contact";
import { OWNER, SOURCE_URL } from "@/lib/landing/site";

export const metadata: Metadata = {
  title: "Términos · Ya Quedamos",
  alternates: { canonical: TERMS_PATH },
  description: "Las reglas para usar Ya Quedamos: qué hace la app, qué no hace y qué te toca a ti.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Términos de uso"
      updated="22 de diciembre de 2026"
      summary={[
        "Ya Quedamos es gratis y sirve para llevar cuentas entre personas que se conocen.",
        "No es un banco: no guarda, no cobra ni mueve dinero.",
        "La inteligencia artificial se puede equivocar. Revisa cada ticket antes de guardarlo.",
        "Tienes que tener 18 años o más.",
      ]}
    >
      <Clause title="El acuerdo">
        <p>
          {`Estos términos son un acuerdo entre tú y ${OWNER}, que hace y opera Ya Quedamos. `}
          Los aceptas al crear tu cuenta. Si no estás de acuerdo, no la uses. El{" "}
          <TextLink href={PRIVACY_PATH}>aviso de privacidad</TextLink> explica qué pasa con tus
          datos.
        </p>
      </Clause>

      <Clause title="Qué hace la app, y qué no">
        <p>
          Anota gastos compartidos, calcula cuánto le toca a cada quien y propone quién le paga a
          quién. Los pagos se hacen fuera de la app: aquí solo queda anotado que alguien pagó y que
          alguien confirmó que recibió.
        </p>
        <p>
          Lo que aparece en un Plan es lo que sus integrantes escribieron. No es un comprobante
          fiscal, un contrato ni una asesoría financiera, y nosotros no cobramos deudas ni
          resolvemos desacuerdos entre ustedes.
        </p>
      </Clause>

      <Clause title="La lectura de tickets">
        <p>
          Una inteligencia artificial lee la foto y propone el gasto. Puede contener errores, sobre
          todo en precios y cantidades: revísalo siempre antes de guardarlo. Hay un límite de
          lecturas al mes por persona, y la lectura puede pausarse; entonces los gastos se escriben
          a mano.
        </p>
      </Clause>

      <Clause title="Tu cuenta">
        <ul>
          <li>Es para personas de 18 años o más.</li>
          <li>Es tuya: cuida tu correo y tu contraseña, y no la compartas.</li>
          <li>Usa un correo que sea tuyo y un nombre con el que tus amigos te reconozcan.</li>
        </ul>
      </Clause>

      <Clause title="Lo que te toca a ti">
        <ul>
          <li>Anotar gastos reales y agregar solo a personas que estén de acuerdo.</li>
          <li>
            No subir contenido ilegal ni datos de otras personas que no hagan falta, como los
            números de una tarjeta.
          </li>
          <li>
            No usar la app para acosar, engañar o cobrar deudas ajenas al grupo, ni tratar de entrar
            a Planes que no son tuyos.
          </li>
          <li>No saturar el servicio ni saltarse sus límites con programas automáticos.</li>
        </ul>
        <p>
          Lo que escribes y subes sigue siendo tuyo. Nos das permiso de guardarlo y mostrarlo a las
          personas de tu Plan, que es lo que hace falta para que la app funcione.
        </p>
        <p>Si alguien no respeta estas reglas, podemos cerrar su cuenta.</p>
      </Clause>

      <Clause title="El servicio">
        <p>
          Ya Quedamos es gratis. Se ofrece tal como está: hacemos lo posible para que funcione y
          para cuidar tus cuentas, pero puede fallar, cambiar o dejar de estar disponible. Si
          fuéramos a cerrarla, te avisaríamos con tiempo para que descargues tus cuentas. Descarga
          de vez en cuando las que te importen.
        </p>
        <p>
          Hasta donde la ley lo permite, no respondemos por pérdidas que vengan de un dato mal
          escrito, de una lectura equivocada o de un pago entre ustedes. Nada de esto limita los
          derechos que la ley te da y a los que no puedes renunciar.
        </p>
        <p>
          Si más adelante hay funciones de paga, serán opcionales y conocerás su precio antes de
          pagar.
        </p>
      </Clause>

      <Clause title="El código y la marca">
        <p>
          El <TextLink href={SOURCE_URL}>código</TextLink> está a la vista para que cualquiera pueda
          revisarlo, pero no es de uso libre: todos los derechos están reservados. Tampoco se pueden
          usar el nombre, el logo ni el dibujo del ticket sin permiso.
        </p>
      </Clause>

      <Clause title="Terminar">
        <p>
          Puedes borrar tu cuenta cuando quieras, en Ajustes. Antes de hacerlo, salda lo que debas y
          descarga lo que quieras conservar.
        </p>
      </Clause>

      <Clause title="Cambios, ley y contacto">
        <p>
          Si estos términos cambian, publicamos aquí la versión nueva con su fecha, y si el cambio
          es importante te avisamos antes. Se rigen por las leyes de México. Si tienes una duda o
          algo no te parece, escribe <ContactEmail />.
        </p>
      </Clause>
    </LegalPage>
  );
}
