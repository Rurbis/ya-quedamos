# Respaldos de Ya Quedamos

Cada domingo a las 3:00 se hace una copia de la base de datos, se cifra y se guarda aquí 90 días. Después se borra sola. En la misma corrida **se recupera en una base vacía, para comprobar que sirve**.

Este repositorio es **privado** y así tiene que seguir.

- **Lleva:** las cuentas, los Planes, los gastos, los pagos, el historial y los avisos.
- **No lleva:** las fotos, las sesiones abiertas ni las direcciones IP. Después de recuperar, todos vuelven a entrar.

## Encenderlo (una sola vez)

En este repositorio, **Settings → Secrets and variables → Actions**:

1. Pestaña **Secrets**, **New repository secret**, nombre `BACKUP_PASSPHRASE`: una frase de 20 caracteres o más que inventes tú. **Guárdala también en tu gestor de contraseñas: sin ella los respaldos no se pueden abrir, y nadie la puede recuperar.**
2. Otra vez **New repository secret**, nombre `SUPABASE_ACCESS_TOKEN`: el token de Supabase, limitado al proyecto que se respalda.
3. Pestaña **Variables**: `SUPABASE_PROJECT` es la referencia de ese proyecto. Ya está puesta la de desarrollo; al abrir producción se cambia por la suya.

Luego **Actions → Respaldo semanal → Run workflow**. En unos cuatro minutos debe quedar en verde, con un archivo `respaldo-…` abajo, en "Artifacts".

Si un domingo falla, GitHub te manda un correo.

## Recuperar una copia

Hazlo con Claude: son comandos. Se necesita el archivo (**Actions**, la corrida del día, "Artifacts") y la frase.

1. Crear un proyecto nuevo de Supabase, vacío. Nunca encima del que tiene datos: el programa se niega.
2. Aplicarle las migraciones hasta la de la copia. El programa dice cuál es si no coinciden.
3. `PSQL='psql postgresql://…' BACKUP_PASSPHRASE='…' ops/backup/restore.sh respaldo.tar.gz.gpg`
4. Configurar el login del proyecto nuevo y apuntar la app hacia él ([docs/produccion.md](https://github.com/Rurbis/ya-quedamos/blob/main/docs/produccion.md)).

O todo o nada: si una fila no llega, no se guarda ninguna.
