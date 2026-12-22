const QUESTIONS = [
  {
    question: "¿Cuánto cuesta?",
    answer:
      "Nada, y no te pide tarjeta. Lo único con límite es la lectura de tickets con inteligencia artificial: 30 al mes por persona.",
  },
  {
    question: "¿Mis amigos necesitan una cuenta?",
    answer:
      "No para entrar en la división: los agregas con su nombre. La necesitan para ver el Plan, anotar gastos y confirmar pagos.",
  },
  {
    question: "¿Cómo se crea la cuenta?",
    answer: "Con Google, con un código que llega a tu correo o con una contraseña. Tú eliges.",
  },
  {
    question: "¿La app mueve el dinero?",
    answer:
      "No. Se pagan por transferencia, en efectivo o como quieran, y en la app queda anotado que ya se pagó.",
  },
  {
    question: "¿Y si alguien dice que ya pagó y no me llegó?",
    answer: "Tocas «No me llegó» y la deuda sigue igual. Solo cuenta lo que confirma quien recibe.",
  },
  {
    question: "¿Quién ve nuestros gastos?",
    answer:
      "Solo quienes están en ese Plan. Quien abre un link de invitación ve el nombre del Plan y quién lo invita, y nada más hasta que lo acepten.",
  },
  {
    question: "¿Y si la inteligencia artificial lee mal el ticket?",
    answer:
      "Te avisa cuando la suma no cuadra y te deja corregir cada artículo. Nada se guarda hasta que tú lo digas.",
  },
  {
    question: "¿Se puede en otra moneda?",
    answer:
      "Sí. Cada Plan usa la suya, desde pesos mexicanos hasta euros o yenes. No hace conversiones entre monedas.",
  },
  {
    question: "¿Hay que bajarla de una tienda?",
    answer:
      "No. Se abre en el navegador del celular o de la computadora, y si quieres la pones en tu pantalla de inicio como cualquier app.",
  },
  {
    question: "¿Qué pasa si borro mi cuenta?",
    answer:
      "Se borran tus datos personales. En los Planes que compartías quedas como «Usuario eliminado», para no descuadrar las cuentas de los demás.",
  },
] as const;

/** Everything is answered at a glance: nothing to open. */
export function Questions() {
  return (
    <section
      id="preguntas"
      aria-labelledby="preguntas-titulo"
      className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 pb-28 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:pb-44"
    >
      <h2 id="preguntas-titulo" className="yq-rise text-headline lg:col-span-4">
        Antes de <br className="max-lg:hidden" />
        empezar
      </h2>
      <dl className="gap-14 lg:col-span-8 lg:columns-2">
        {QUESTIONS.map(({ question, answer }) => (
          <div key={question} className="mb-7 break-inside-avoid">
            <dt className="text-heading">{question}</dt>
            <dd className="mt-1 text-pretty">{answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
