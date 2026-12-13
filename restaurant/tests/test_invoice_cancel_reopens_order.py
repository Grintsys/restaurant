from unittest import TestCase
from unittest.mock import Mock, patch

import frappe

from restaurant.checkout import invoice_events

INVOICE = frappe._dict(name="SINV-1", company="Restaurante", restaurant_order="ORD-1")


class TestInvoiceCancelReopensOrder(TestCase):
    def cancel(self, order, invoice=INVOICE):
        database = Mock()
        database.get_value.return_value = order
        reopened = Mock()
        with (
            patch.object(frappe, "db", database),
            patch.object(frappe, "get_doc", return_value=reopened),
            patch.object(invoice_events, "_restore_order_totals") as restore,
            patch("restaurant.orders.validation.sync_table_status_for_order") as sync_table,
            patch("restaurant.kitchen.kds.publish_kds_realtime_update") as publish,
        ):
            invoice_events.reopen_order_after_invoice_cancel(invoice, "on_cancel")
        return database, reopened, restore, sync_table, publish

    def test_invoice_without_restaurant_order_is_ignored(self):
        database, *_ = self.cancel(None, frappe._dict(name="SINV-2", company="Restaurante"))
        database.get_value.assert_not_called()
        database.set_value.assert_not_called()

    def test_billed_order_is_reopened_and_loses_its_invoice_links(self):
        order = frappe._dict(company="Restaurante", sales_invoice="SINV-1", status="Facturada")
        database, reopened, restore, sync_table, publish = self.cancel(order)

        self.assertTrue(database.get_value.call_args.kwargs["for_update"])
        database.set_value.assert_called_once_with("Restaurant Order", "ORD-1", {
            "sales_invoice": None, "cai": None, "due_date_cai": None, "status": "En curso",
        })
        restore.assert_called_once_with(reopened)
        sync_table.assert_called_once_with(reopened)
        publish.assert_called_once_with(reopened, "on_cancel")

    def test_an_order_in_another_state_keeps_its_state(self):
        order = frappe._dict(company="Restaurante", sales_invoice="SINV-1", status="En curso")
        database, *_ = self.cancel(order)
        self.assertNotIn("status", database.set_value.call_args.args[2])

    def test_order_linked_to_another_invoice_or_company_is_not_touched(self):
        for order in (
            frappe._dict(company="Restaurante", sales_invoice="SINV-9", status="Facturada"),
            frappe._dict(company="Otra empresa", sales_invoice="SINV-1", status="Facturada"),
        ):
            database, _reopened, restore, *_ = self.cancel(order)
            database.set_value.assert_not_called()
            restore.assert_not_called()

    def test_totals_are_recomputed_from_the_order_lines(self):
        order = Mock()
        with patch("restaurant.orders.validation.validate_order") as validate:
            invoice_events._restore_order_totals(order)
        validate.assert_called_once_with(order)
        order.db_update.assert_called_once()

    def test_an_invalid_order_never_blocks_the_native_cancellation(self):
        order = Mock()
        with (
            patch("restaurant.orders.validation.validate_order", side_effect=frappe.ValidationError),
            patch.object(frappe, "clear_messages") as clear_messages,
        ):
            invoice_events._restore_order_totals(order)
        clear_messages.assert_called_once()
        order.db_update.assert_not_called()

    def test_native_invoice_cancellation_is_hooked(self):
        from restaurant import hooks

        handler = hooks.doc_events["Sales Invoice"]["on_cancel"]
        handlers = handler if isinstance(handler, list) else [handler]
        self.assertIn("restaurant.checkout.invoice_events.reopen_order_after_invoice_cancel", handlers)
