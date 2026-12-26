# Pantalla "Usuarios": líderes, roles y permisos

Estado: **pendiente de aprobación**

## Para qué
Hoy no se puede crear un líder desde la app: hay que hacerlo a mano en Supabase.
Por eso hay 2 admins, ningún líder y un solo grupo. El administrador debe poder
crear líderes y asignarles grupos desde la app, sin tocar la base de datos.

## Enfoques considerados
| Enfoque | A favor | En contra |
|---|---|---|
| **A. Pantalla Usuarios para admins** (elegido) | El admin lo resuelve todo en la app | Más trabajo |
| B. Solo corregir fallas | Poco trabajo | Los líderes se siguen creando a mano |
| C. Cada persona se registra y el admin aprueba | El admin no escribe datos | Obliga a abrir el registro de cuentas, que hoy está cerrado |

## Qué verá el administrador
Una sección **Usuarios** (`/dashboard/usuarios`), visible solo para admins:

- **Lista:** nombre, correo, rol, si está activo y qué grupos lidera.
- **Crear usuario:** nombre, correo y rol (líder o administrador).
  La app genera una **contraseña temporal** que se muestra una sola vez, con
  botones para copiarla o enviarla por WhatsApp.
- **Editar:** cambiar nombre o rol, desactivar o reactivar, y generar una nueva
  contraseña temporal.
- **Grupos:** elegir qué grupos lidera esa persona. Cada grupo tiene un solo
  líder; una persona puede liderar varios.

Quien entra con contraseña temporal debe cambiarla antes de usar la app.

## Reglas
- Nadie puede desactivarse ni quitarse el rol de admin a sí mismo.
- Siempre queda al menos un admin activo.
- Si se desactiva o se quita el rol a alguien que lidera grupos, la app pide
  elegir el nuevo líder de cada grupo antes de guardar.
- Las cuentas no se borran; se desactivan.
- Cada alta y cada cambio de rol o estado queda en la actividad.

## Líderes: agregar jóvenes a su grupo
- En "Agregar", el líder ve a los jóvenes **sin grupo** (solo el nombre) además
  de los de sus otros grupos.
- Puede pasar a uno sin grupo a un grupo que él lidera. No puede quitarle
  jóvenes a otro líder ni ver su teléfono antes de agregarlo.

## Base de datos (migración)
- Las reglas de acceso solo cuentan el rol si la cuenta está **activa**.
- Se quita la posibilidad de que un líder cree o modifique grupos saltándose la
  app (la app lo hace desde el servidor, que ya valida permisos).

## Funciones antiguas
`auth`, `jovenes` y `grupos` (Edge Functions) no las llama la web. Antes de
retirarlas se revisan sus registros de uso; si nadie las llama, se quitan de
Supabase y del repositorio, junto con `create-user`.

## Fuera de alcance
Invitaciones por correo (no hay servidor de correo configurado), borrar cuentas,
el rol `visitante` y cambiar la configuración del panel de Supabase.

## Decisiones técnicas (a cargo de quien construye)
- Rutas `app/api/users` y `app/api/users/[id]`, solo admin, con `exigirUsuario`.
- La marca "debe cambiar contraseña" va en `app_metadata`, que el propio usuario
  no puede editar; la quita el servidor al guardar la nueva contraseña.
- La contraseña temporal se genera en el servidor, aleatoria, y no se guarda ni
  se imprime en registros.

## Cómo se comprueba
- Pruebas de cada ruta con admin, líder, cuenta sin permisos y cuenta desactivada.
- La migración se ensaya en una transacción que se revierte antes de aplicarla.
- Recorrido en navegador: crear líder, primer ingreso, cambio de contraseña,
  agregar un joven sin grupo.
- Nada se aplica en producción ni se fusiona sin tu permiso.
