# 007 · La configuración de cada caja vive solo en el Perfil de POS (15/12/2026)

**Estado:** Aceptada

## Contexto

La configuración del restaurante estaba guardada en tres lugares:

- **Restaurant Settings**, un formulario propio y único para todas las cajas.
- Una copia por caja en los valores por defecto de Frappe (`rpos_cfg_<perfil>`).
- El **Perfil de POS** de ERPNext, con los métodos de pago, el almacén y la contabilidad.

Una misma opción podía tener valores distintos en cada lugar. Además, dos sucursales no podían tener, por ejemplo, un protector de pantalla diferente.

## Decisión

1. **El Perfil de POS es la única fuente** de la configuración de cada caja.
2. Lo que ya existe se reutiliza: métodos de pago, grupos de productos, formatos de impresión, cuentas, usuarios y la casilla `posa_tax_inclusive` de POS Awesome, que indica si el precio ya incluye el impuesto.
3. Lo que ERPNext no tiene se agrega como campos personalizados `restaurant_*`, versionados en `restaurant/fixtures/custom_field.json`.
4. `restaurant/public/js/pos_profile_restaurant.js` ordena el formulario solo cuando se abre desde el módulo Restaurante. Desde Contabilidad se ve el formulario nativo.
5. El permiso se valida en el servidor (`validate_profile_editor`): un supervisor cambia las opciones del restaurante de su sucursal, y solo Contabilidad o un administrador cambia cuentas, impuestos y usuarios.
6. Se eliminaron Restaurant Settings, sus dos tablas hijas y la copia por caja.

## Alternativas consideradas

- **Mantener el formulario propio y sincronizarlo con el Perfil de POS.** Descartada: seguiría habiendo dos copias que pueden diferir.
- **Modificar el Perfil de POS dentro de ERPNext.** Descartada: cambiaría el núcleo y complicaría las actualizaciones.

## Consecuencias

- Una opción nueva se agrega como campo `restaurant_*` del Perfil de POS, nunca en otro formulario.
- El parche `restaurant.patches.v14_0.move_settings_to_pos_profile` copia a cada caja los valores que estaba usando y después borra lo anterior. **No tiene vuelta atrás automática: antes de ejecutar `bench migrate` hay que respaldar la base.**
- La base queda con dos tablas menos (`Restaurant Settings Category` y `Restaurant Settings Payment`).
- Los perfiles los crea Contabilidad o un administrador; el supervisor solo los edita.

**Evidencia:** `restaurant/pos_settings/config.py`, `restaurant/tests/test_pos_profile_settings.py` (12 pruebas).

**Actualización del 17/12/2026:** la pantalla del cliente siguió esta decisión. Sus opciones son siete campos `restaurant_display_*` del Perfil de POS, sin un formulario nuevo.
