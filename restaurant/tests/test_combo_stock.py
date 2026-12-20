"""Combo choices and extras leave the warehouse through the native Sales Invoice and come back on cancel."""

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import flt

from restaurant.tests import test_invoice_stock


class TestComboStock(FrappeTestCase):
    def setUp(self):
        super().setUp()
        self.sale = test_invoice_stock.TestRestaurantInvoiceStock()
        self.addCleanup(self.sale.doCleanups)
        self.sale.setUp()

        self.combo = self.sale.make_item("COMBO", is_stock_item=0, restaurant_options_enabled=1)
        self.drink = self.sale.make_item("DRINK")
        self.water = self.sale.make_item("WATER")
        self.burger = self.sale.make_item("BURGER", is_stock_item=0)
        self.make_group("Bebidas", [("Refresco", self.drink, 1), ("Agua", self.water, 2)])
        self.make_group("Platos", [("Hamburguesa", self.burger, 1)])

    def make_group(self, name, options, effect="Incluir en combo"):
        frappe.get_doc({
            "doctype": "Restaurant Option Group",
            "main_item": self.combo,
            "group_name": name,
            "min_selections": 0,
            "max_selections": 1,
            "currency": frappe.get_cached_value("Company", self.sale.company, "default_currency"),
            "options": [
                {"option_label": label, "effect": effect,
                 **({"item_code": item, "qty": qty, "uom": self.sale.uom} if item else {})}
                for label, item, qty in options
            ],
        }).insert(ignore_permissions=True)

    def order_combo(self, qty=1, chosen=(("Bebidas", "Refresco"), ("Platos", "Hamburguesa")), tampered=None, effect="Incluir en combo"):
        options = [{"group_name": group, "option_label": label, "effect": effect, **(tampered or {})}
                   for group, label in chosen]
        return self.sale.make_order({
            "item_code": self.combo, "qty": qty, "selected_options": options,
        })

    def set_limits(self, group_name, minimum, maximum):
        group = frappe.get_doc("Restaurant Option Group", {"main_item": self.combo, "group_name": group_name})
        group.update({"min_selections": minimum, "max_selections": maximum})
        group.save(ignore_permissions=True)

    def test_server_rejects_a_dish_without_its_required_option(self):
        self.set_limits("Bebidas", 1, 1)
        with self.assertRaisesRegex(frappe.ValidationError, "al menos 1"):
            self.order_combo(chosen=(("Platos", "Hamburguesa"),))
        self.assertTrue(self.order_combo()["name"])

    def test_server_rejects_more_options_than_allowed(self):
        with self.assertRaisesRegex(frappe.ValidationError, "como máximo 1"):
            self.order_combo(chosen=(("Bebidas", "Refresco"), ("Bebidas", "Agua")))

    def test_a_new_limit_does_not_block_an_open_account(self):
        order = self.order_combo(chosen=())
        self.set_limits("Bebidas", 1, 1)
        doc = frappe.get_doc("Restaurant Order", order["name"])
        doc.customer_note = "Sin cambios en los productos"
        doc.save()
        doc.append("items", {"item_code": self.combo, "qty": 1, "base_rate": 100})
        with self.assertRaisesRegex(frappe.ValidationError, "al menos 1"):
            doc.save()

    def test_limits_are_ignored_when_the_dish_has_its_options_turned_off(self):
        self.set_limits("Bebidas", 1, 1)
        frappe.db.set_value("Item", self.combo, "restaurant_options_enabled", 0)
        self.assertTrue(self.order_combo(chosen=())["name"])

    def test_chosen_drink_leaves_the_warehouse_and_returns_on_cancel(self):
        self.sale.receive_stock(self.drink, 5)
        order = self.order_combo(qty=2)

        invoice = self.sale.pay(order)
        self.assertEqual(invoice.update_stock, 1)
        self.assertEqual(self.sale.invoice_ledger(invoice), [
            {"item_code": self.drink, "warehouse": self.sale.warehouse, "actual_qty": -2},
        ])
        self.assertEqual(self.sale.stock_qty(self.drink), 3)

        component = next(row for row in invoice.items if row.item_code == self.drink)
        self.assertEqual((flt(component.qty), flt(component.rate), flt(component.amount)), (2, 0, 0))
        self.assertIn("combo", component.description)
        self.assertNotIn(self.burger, [row.item_code for row in invoice.items])  # dishes are not stock
        self.assertEqual(flt(invoice.grand_total, 2), flt(order["grand_total"], 2))

        invoice.cancel()
        self.assertEqual(self.sale.stock_qty(self.drink), 5)

    def test_configured_quantity_is_multiplied_by_the_combos_sold(self):
        self.sale.receive_stock(self.water, 6)
        invoice = self.sale.pay(self.order_combo(qty=3, chosen=(("Bebidas", "Agua"),)))
        self.assertEqual(self.sale.invoice_ledger(invoice), [
            {"item_code": self.water, "warehouse": self.sale.warehouse, "actual_qty": -6},
        ])

    def test_browser_cannot_change_what_leaves_the_warehouse(self):
        self.sale.receive_stock(self.drink, 1)
        self.sale.receive_stock(self.water, 10)
        order = self.order_combo(tampered={"item_code": self.water, "qty": 10})

        invoice = self.sale.pay(order)
        self.assertEqual(self.sale.invoice_ledger(invoice), [
            {"item_code": self.drink, "warehouse": self.sale.warehouse, "actual_qty": -1},
        ])
        self.assertEqual(self.sale.stock_qty(self.water), 10)

    def test_combo_without_stock_of_its_component_is_rejected(self):
        self.sale.assert_stock_rejection(self.order_combo())
        self.assertEqual(self.sale.stock_qty(self.drink), 0)

    def test_note_only_options_do_not_move_stock(self):
        self.make_group("Término", [("Bien cocido", None, None)], effect="Solo indicación")
        invoice = self.sale.pay(self.order_combo(chosen=(("Término", "Bien cocido"),)))
        self.assertEqual(invoice.update_stock, 0)
        self.assertEqual(self.sale.invoice_ledger(invoice), [])
        self.assertEqual([row.item_code for row in invoice.items], [self.combo])

    def test_extra_leaves_the_warehouse_and_returns_on_cancel(self):
        # The dish has no recipe: an extra moves its own item anyway.
        self.make_group("Extras", [("Pepperoni", self.drink, 2)], effect="Agregar componente")
        self.sale.receive_stock(self.drink, 10)
        order = self.order_combo(qty=3, chosen=(("Extras", "Pepperoni"),), effect="Agregar componente")

        invoice = self.sale.pay(order)
        self.assertEqual(self.sale.invoice_ledger(invoice), [
            {"item_code": self.drink, "warehouse": self.sale.warehouse, "actual_qty": -6},
        ])
        extra = next(row for row in invoice.items if row.item_code == self.drink)
        self.assertEqual((flt(extra.qty), flt(extra.rate), flt(extra.amount)), (6, 0, 0))
        self.assertTrue(extra.description.startswith("Extra de"))
        self.assertEqual(flt(invoice.grand_total, 2), flt(order["grand_total"], 2))

        invoice.cancel()
        self.assertEqual(self.sale.stock_qty(self.drink), 10)

    def test_renamed_extra_still_moves_stock_and_keeps_its_price_on_open_orders(self):
        self.make_group("Extras", [("Pepperoni", self.drink, 1)], effect="Agregar componente")
        group = frappe.get_doc("Restaurant Option Group", {"main_item": self.combo, "group_name": "Extras"})
        option = group.options[0]
        option.additional_amount = 3
        group.save(ignore_permissions=True)
        self.sale.receive_stock(self.drink, 4)
        order = self.sale.make_order({
            "item_code": self.combo, "qty": 1,
            "selected_options": [{"option_id": option.name, "group_name": "Extras", "option_label": "Pepperoni"}],
        })

        option.option_label = "Peperoni"
        group.save(ignore_permissions=True)

        invoice = self.sale.pay(order)
        self.assertEqual(self.sale.invoice_ledger(invoice), [
            {"item_code": self.drink, "warehouse": self.sale.warehouse, "actual_qty": -1},
        ])
        self.assertEqual(flt(frappe.db.get_value("Restaurant Order Item", {"parent": order["name"]}, "options_rate")), 3)
        self.assertEqual(flt(invoice.grand_total, 2), flt(order["grand_total"], 2))
