# Borrador — evidencia de los 5 flujos (semana 8)

> Borrador local, **sin subir**. Sirve para llenar la Fase 0 de la plataforma y, al final, para la bitácora de la semana 8.
> Todo texto marcado «por confirmar» debe verse en la demo (`https://demo.grintsys.com`) antes de declararlo.

Para cada flujo la plataforma pide: URL de la pantalla, archivo de código y un texto copiado tal cual.

| # | Flujo | URL de la pantalla | Archivo de código | Texto visible | Pruebas |
|---|---|---|---|---|---|
| 1 | Pedido y cobro en el POS (MVP) | `/app/restaurant-pos` | `restaurant/restaurant/page/restaurant_pos/restaurant_pos.js` y `restaurant/checkout/invoice.py` | «LEAF Restaurant POS» (título de la página, `restaurant_pos.json`) | `test_checkout_acceptance.py` |
| 2 | Fiscal: impuesto por producto y totales | `/app/restaurant-pos` (cobro) | `restaurant/checkout/invoice.py` (`pay_and_invoice_order`) | «✓ Emitir Factura SAR y Cobrar» (`restaurant_pos.js:4111`) | `test_item_tax_resolution.py`, `test_native_fiscal_parity.py` |
| 3 | Cobro con varios métodos de pago | `/app/restaurant-pos` (cobro) | `restaurant/checkout/invoice.py` | por confirmar en pantalla | `test_mixed_payment.py` |
| 4 | **Cocina (KDS)** | `/app/restaurant-kds` | `restaurant/kds.py` (`get_kds_state`, `toggle_item`) y `restaurant_kds.js` | «Cocina KDS» (`restaurant_kds.js:16`) | `test_kds.py` (30 pruebas) |
| 5 | **Dividir o transferir cuenta** | `/app/restaurant-pos` → Acciones | `restaurant/order_operations.py` (`split_account`, `transfer_account`) y `restaurant_pos.js` | «Dividir la cuenta» (`restaurant_pos.js:4605`) o botón «Dividir orden» (`:4644`) | `test_order_operations.py` (35 pruebas) |

## Pendiente de comprobar en la demo (lo hace Manuel)
- [ ] `/app/restaurant-kds` abre y muestra las comandas.
- [ ] En el POS, una cuenta en curso → Acciones → aparece «Dividir».
- [ ] Texto exacto del flujo 3 (cobro con varios métodos).
- [ ] Los flujos 1 a 3 siguen funcionando en la demo.

## Documentos de apoyo
- Cocina: `docs/kds-verificacion.md`, `docs/kitchen-display.md`.
- Dividir y transferir: `docs/transferir-dividir.md`, `docs/transferir-dividir-verificacion.md`.
