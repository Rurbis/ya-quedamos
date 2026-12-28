import type { Metadata } from "next";
import { ContactAddress, ContactEmail } from "@/components/legal/contact-lines";
import { Clause, LegalPage } from "@/components/legal/legal-page";
import { TextLink } from "@/components/ui/text-link";
import { PRIVACY_PATH } from "@/lib/landing/legal-contact";
import { OWNER } from "@/lib/landing/site";

export const metadata: Metadata = {
  title: "Aviso de privacidad · Ya Quedamos",
  alternates: { canonical: PRIVACY_PATH },
  description:
    "Qué datos guarda Ya Quedamos, para qué los usa, quién los procesa y cómo corregirlos o borrarlos.",
};

/*
 * Every sentence has to be true of the code and of the database. A change that stores something new, or
 * sends it to somebody new, changes this page in the same commit (SPEC-landing §6). It follows articles
 * 15 and 16 of the LFPDPPP (DOF 20-03-2025): https://www.diputados.gob.mx/LeyesBiblio/ref/lfpdppp.htm
 */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Aviso de privacidad"
      updated="27 de diciembre de 2026"
      summary={[
        "Guardamos lo necesario para llevar tus cuentas: tu correo, tu nombre y lo que anotas en tus Planes.",
        "Lo que anotas lo ven las personas de ese Plan, y nadie más.",
        "No vendemos tus datos, no hay anuncios y no pedimos datos de tu banco.",
        "Puedes descargar tus cuentas, corregir tus datos y borrar tu cuenta cuando quieras.",
      ]}
    >
      <Clause title="Quién responde por tus datos">
        <p>
          {`${OWNER} es la persona responsable del tratamiento de tus datos personales en Ya Quedamos. `}
          Su domicilio es <ContactAddress />. Para cualquier asunto de privacidad, escribe{" "}
          <ContactEmail />.
        </p>
      </Clause>

      <Clause title="Qué datos guardamos">
        <ul>
          <li>
            <strong className="font-semibold">Tu cuenta:</strong> tu correo, tu nombre visible, tu
            foto si pones una, y el tema que elegiste. Si entras con Google, recibimos de Google tu
            correo, tu nombre y la dirección de tu foto. Si usas contraseña, se guarda cifrada y
            nadie la puede leer.
          </li>
          <li>
            <strong className="font-semibold">Tus Planes:</strong> los gastos con su descripción,
            monto, fecha, categoría y notas; cómo se dividen; los pagos y los saldos; quién está en
            cada Plan y el historial de lo que cambió.
          </li>
          <li>
            <strong className="font-semibold">Fotos de tickets,</strong> si las subes, los artículos
            que se leen de ellas y una huella de la imagen, que sirve para avisar cuando la misma
            foto ya está en el Plan.
          </li>
          <li>
            <strong className="font-semibold">Tus amigos:</strong> con quién te agregaste y desde
            cuándo, las solicitudes y las invitaciones a Planes que mandas y recibes, a quién
            bloqueaste, y el link con el que otras personas te pueden agregar.
          </li>
          <li>
            <strong className="font-semibold">Avisos:</strong> cuáles quieres recibir y, si los
            activas, la dirección que tu navegador crea para mandártelos.
          </li>
          <li>
            <strong className="font-semibold">Uso y seguridad:</strong> cuántos tickets has leído
            con inteligencia artificial, y la dirección IP y el tipo de navegador de tus sesiones.
          </li>
        </ul>
        <p>
          Tus gastos, pagos y saldos son información patrimonial, y por eso te pedimos tu
          consentimiento expreso antes de empezar. No pedimos datos sensibles, como los de salud,
          religión o preferencias: evita escribirlos en las descripciones, las notas o los nombres,
          y tapa en las fotos lo que no haga falta, como los números de una tarjeta.
        </p>
      </Clause>

      <Clause title="Para qué los usamos">
        <p>
          Solo para que la app funcione. Todos estos usos son necesarios para darte el servicio:
        </p>
        <ul>
          <li>Crear tu cuenta, dejarte entrar y protegerla.</li>
          <li>Llevar las cuentas de tus Planes y mostrarlas a quienes están en ellos.</li>
          <li>Leer las fotos de los tickets que tú eliges.</li>
          <li>Mandarte los códigos para entrar y los avisos que tengas activados.</li>
          <li>Evitar abusos y arreglar lo que falle.</li>
        </ul>
        <p>
          No los usamos para publicidad ni para hacer perfiles de ti. Si algún día quisiéramos
          usarlos para otra cosa, te lo preguntaríamos antes.
        </p>
      </Clause>

      <Clause title="Quién ve lo que anotas">
        <p>
          Las personas del mismo Plan ven tu nombre, tu foto y todo lo que se anota en él. No ven tu
          correo ni tus otros Planes. Quien abre un link para unirse solo ve el nombre del Plan y
          quién invita, hasta que alguien que lo administra lo acepta. Si te invitan a un Plan sin
          link, su historial dice quién te invitó.
        </p>
        <p>
          Tus amigos ven tu nombre, tu foto, desde cuándo son amigos y los Planes que tienen en
          común. No ven tu correo, tus otros Planes ni cuánto debes. A quien te ve en uno de sus
          Planes le sugerimos agregarte, mientras recibas solicitudes. Quien abre tu link de amistad
          ve tu nombre. Las personas a quienes mandas una solicitud o invitas a un Plan ven tu
          nombre y tu foto. Si bloqueas a alguien no se lo decimos.
        </p>
        <p>
          Quien administra la plataforma ve cifras de uso, sin nombres ni gastos. Por ser quien
          opera la base de datos podría consultarla para arreglar una falla o cumplir una orden
          legal, y no lo hace para nada más.
        </p>
      </Clause>

      <Clause title="Quién nos ayuda a procesarlos">
        <p>
          Estas empresas guardan o procesan datos por encargo nuestro, solo para dar el servicio.
          Sus servidores pueden estar fuera de México.
        </p>
        <ul>
          <li>
            <strong className="font-semibold">Supabase</strong> guarda la base de datos, las fotos y
            las cuentas.
          </li>
          <li>
            <strong className="font-semibold">Cloudflare</strong> publica la app, comprueba que
            quien entra no sea un robot y lee con inteligencia artificial la foto de cada ticket que
            escaneas. Se compromete a no guardar esas fotos ni usarlas para entrenar modelos.
          </li>
          <li>
            <strong className="font-semibold">Google</strong> te deja entrar con tu cuenta, si lo
            eliges.
          </li>
          <li>
            <strong className="font-semibold">Resend</strong> manda los correos.
          </li>
          <li>
            <strong className="font-semibold">GitHub</strong> hace y guarda, en un espacio privado,
            una copia semanal de la base de datos por si algo falla. La copia se guarda cifrada y no
            lleva las fotos.
          </li>
          <li>
            <strong className="font-semibold">El servicio de avisos de tu navegador</strong> (de
            Google, Apple, Mozilla o Microsoft) entrega las notificaciones que actives. Van
            cifradas: no puede leerlas.
          </li>
        </ul>
        <p>
          No transferimos tus datos a nadie más, salvo cuando una autoridad los pida conforme a la
          ley. Por eso no te pedimos permiso para transferencias.
        </p>
      </Clause>

      <Clause title="Cuánto tiempo los guardamos">
        <ul>
          <li>Tu cuenta, hasta que la borres.</li>
          <li>
            Los gastos, los pagos y el historial, mientras exista el Plan. Un gasto borrado se queda
            en la papelera del Plan, de donde se puede restaurar.
          </li>
          <li>
            Un Plan sin gastos que alguien elimina se queda 30 días en la papelera, de donde un
            admin lo puede recuperar o borrar para siempre. Después se borra solo. También se borra
            cuando no queda en él nadie con cuenta.
          </li>
          <li>La foto de un ticket que quitas se borra en uno o dos días.</li>
          <li>Los avisos dentro de la app, 60 días.</li>
          <li>
            Tus amigos y a quién bloqueaste, hasta que los quites. Las solicitudes de amistad, 30
            días; las invitaciones a un Plan, 60 días como máximo.
          </li>
          <li>
            Al borrar tu cuenta se eliminan tu correo, tu nombre, tu foto, tus preferencias y tus
            amigos. En los Planes compartidos quedas como «Usuario eliminado» y los gastos siguen
            ahí, porque también son las cuentas de los demás. Si alguien te había agregado por tu
            nombre o te invitó, ese nombre puede seguir en el historial del Plan.
          </li>
          <li>
            Las copias de respaldo, 90 días. Lo que borras deja de estar en ellas al terminar ese
            plazo.
          </li>
        </ul>
      </Clause>

      <Clause title="Tus derechos y cómo ejercerlos">
        <p>
          Puedes acceder a tus datos, rectificarlos, cancelarlos y oponerte a su uso (derechos
          ARCO), limitar su uso y retirar tu consentimiento. Es gratis, y casi todo lo haces tú en
          el momento:
        </p>
        <ul>
          <li>Corregir tu nombre o tu foto, y elegir tus avisos: en Ajustes.</li>
          <li>Descargar las cuentas de un Plan en Excel o PDF: en Gráficas.</li>
          <li>Borrar tu cuenta y retirar tu consentimiento: en Ajustes, «Eliminar mi cuenta».</li>
        </ul>
        <p>
          Para lo demás escribe <ContactEmail /> desde el correo de tu cuenta. Dinos tu nombre, qué
          datos son y qué derecho quieres ejercer; si es una corrección, dinos cuál es el dato
          correcto. Si alguien actúa por ti, manda también el documento que lo acredita. Te
          respondemos en 20 días hábiles como máximo y, si procede, lo hacemos dentro de los 15
          siguientes. Cada plazo se puede ampliar una vez si el caso lo justifica.
        </p>
        <p>
          Si alguien te agregó por tu nombre a un Plan sin que tengas cuenta, también puedes
          pedirnos que lo quitemos.
        </p>
        <p>
          Si no quedas conforme, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno, que
          protege los datos personales en México.
        </p>
      </Clause>

      <Clause title="Cookies y lo que se guarda en tu navegador">
        <p>
          Usamos solo lo indispensable: las cookies que mantienen tu sesión abierta y, en tu
          navegador, el tema que elegiste, el orden de tus Planes, las pistas que ya cerraste, la
          forma en que entraste la última vez y la pantalla a la que ibas. Cloudflare puede guardar
          una cookie para comprobar que no eres un robot. No hay cookies de publicidad ni de
          medición.
        </p>
        <p>
          Un ticket que escaneas y no guardas queda como borrador solo en tu dispositivo: la foto y
          lo que llevabas escrito. Se borra al guardar el gasto, al descartarlo, al cerrar sesión o
          a los 30 días.
        </p>
      </Clause>

      <Clause title="Menores de edad">
        <p>
          Ya Quedamos es para personas de 18 años o más. Si sabes de una cuenta de alguien menor,
          escríbenos y la borramos.
        </p>
      </Clause>

      <Clause title="Cambios a este aviso">
        <p>
          Si cambia, publicamos aquí la versión nueva con su fecha. Si el cambio es importante, como
          un uso nuevo de tus datos, te avisamos en la app o por correo antes de que empiece. Las
          versiones anteriores quedan a la vista en el{" "}
          <TextLink href="https://github.com/Rurbis/ya-quedamos/commits/main/src/app/(site)/privacidad/page.tsx">
            historial del código
          </TextLink>
          .
        </p>
      </Clause>
    </LegalPage>
  );
}
