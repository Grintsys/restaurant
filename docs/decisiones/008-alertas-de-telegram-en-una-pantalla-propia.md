# 008 · Las alertas de Telegram se configuran en una pantalla propia (16/12/2026)

**Estado:** Aceptada

## Contexto

El módulo avisa por Telegram cuando una caja se cierra con descuadre. El token del bot y el chat estaban en `site_config.json`, así que solo podía cambiarlos alguien con acceso al servidor.

## Decisión

1. **Restaurant Telegram Settings** («Alertas de Telegram») guarda la configuración: activar, token, chat y nombre del chat.
2. El token es un campo `Password` de Frappe: se guarda cifrado y el formulario solo muestra asteriscos. La llave de cifrado está en `site_config.json`, fuera de la base de datos.
3. Solo `System Manager` puede abrirla, detectar el chat o enviar una prueba. El servidor lo valida.
4. Es la única fuente: ya no se lee `site_config.json`.
5. El correo usa la **Cuenta de correo** nativa de Frappe; no se creó otra pantalla.

## Alternativas consideradas

- **Webhook nativo de Frappe.** Descartada: el token quedaría visible en la dirección y en cada registro de envío. Además, solo hace tres intentos en pocos segundos.
- **Variables en el servidor.** Es una práctica válida, pero el restaurante dependería de un técnico para cambiar el token.
- **Campos en el Perfil de POS.** Descartada: el bot es uno para todo el sistema y el token se repetiría en cada caja.

## Consecuencias

- Quien obtenga solo la base de datos no puede leer el token; quien controle el servidor completo, sí. Si el token se filtra, se cambia en @BotFather y el anterior deja de funcionar.
- Al restaurar un respaldo en otro servidor hay que conservar la llave de cifrado o escribir el token de nuevo.
