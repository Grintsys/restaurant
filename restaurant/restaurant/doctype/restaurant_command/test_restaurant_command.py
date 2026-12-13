"""Isolated command configuration, native permissions and pagination tests."""

import io
from copy import deepcopy
from unittest.mock import MagicMock, patch
from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from PIL import Image

from restaurant.pos_settings.commands import get_commands, get_editor_context, save_command
from restaurant.orders.service import _dispatch_station_print_jobs, _station_ticket_text
from restaurant.patches.v14_0 import simplify_command_print_modes
from restaurant.pos_settings.stations import (
    PRINT_MODE_COMPUTER,
    PRINT_MODE_NETWORK,
    PRINT_MODE_SCREEN,
    PRINT_MODES,
    _resolve_command_map,
    escpos_logo,
    get_command_stations,
    next_station_ticket_number,
)


class TestRestaurantCommand(FrappeTestCase):
    transaction_doctypes = (
        "Sales Invoice", "POS Invoice", "Payment Entry", "Stock Entry",
        "Stock Ledger Entry", "GL Entry",
    )

    def setUp(self):
        self.original_user = frappe.session.user
        frappe.set_user("Administrator")
        self.savepoint = "restaurant_command_test"
        frappe.db.savepoint(self.savepoint)
        self.suffix = uuid4().hex[:10]
        self.transaction_counts = {
            doctype: frappe.db.count(doctype) for doctype in self.transaction_doctypes
        }
        self.branch = self.make_branch("Centro")
        self.other_branch = self.make_branch("Norte")
        root = frappe.db.get_value(
            "Item Group", {"is_group": 1, "parent_item_group": ["is", "not set"]}, "name"
        )
        self.parent_group = self.make_group("Menú", root, is_group=1)
        self.first_group = self.make_group("Cocina", self.parent_group)
        self.second_group = self.make_group("Bebidas", self.parent_group)

    def tearDown(self):
        frappe.set_user("Administrator")
        try:
            self.assertEqual(
                {doctype: frappe.db.count(doctype) for doctype in self.transaction_doctypes},
                self.transaction_counts,
                "Command configuration must not create financial or stock transactions",
            )
        finally:
            frappe.db.rollback(save_point=self.savepoint)
            frappe.clear_cache()
            frappe.set_user(self.original_user)

    def make_branch(self, label):
        return frappe.get_doc({
            "doctype": "Branch", "branch": "_Test Comandas " + label + " " + self.suffix,
        }).insert().name

    def make_group(self, label, parent, is_group=0):
        return frappe.get_doc({
            "doctype": "Item Group", "item_group_name": "_Test Comandas " + label + " " + self.suffix,
            "parent_item_group": parent, "is_group": is_group,
        }).insert().name

    def payload(self, label="Cocina", **values):
        document = {
            "command_name": label + " " + self.suffix,
            "branch": self.branch, "enabled": 1,
            "groups": [{"item_group": self.first_group}],
        }
        document.update(values)
        return document

    def make_manager(self):
        email = "restaurant-command-manager-" + self.suffix + "@example.invalid"
        frappe.get_doc({
            "doctype": "User", "email": email, "first_name": "Prueba",
            "send_welcome_email": 0,
            "roles": [{"role": "Restaurant Manager"}],
        }).insert()
        frappe.get_doc({
            "doctype": "User Permission", "user": email, "allow": "Branch",
            "for_value": self.branch, "apply_to_all_doctypes": 1,
        }).insert()
        return email

    def test_create_and_edit_preserve_selected_native_groups(self):
        created = save_command(self.payload(command_name="  Cocina " + self.suffix + "  "))
        self.assertEqual(created["command_name"], "Cocina " + self.suffix)
        self.assertEqual(created["branch"], self.branch)
        self.assertEqual(created["docstatus"], 0)
        context = get_editor_context(created["name"])
        self.assertTrue(context["can_write"])
        self.assertEqual(context["doc"]["groups"][0]["item_group"], self.first_group)
        names = {row.name for row in context["groups"]}
        self.assertTrue({self.parent_group, self.first_group, self.second_group}.issubset(names))
        changes = self.payload(
            name=created["name"], modified=str(created["modified"]),
            command_name="Barra " + self.suffix, enabled=0,
            groups=[{"item_group": self.second_group}],
        )
        updated = save_command(changes)
        self.assertEqual(updated["name"], created["name"])
        self.assertEqual(updated["enabled"], 0)
        self.assertEqual([row["item_group"] for row in updated["groups"]], [self.second_group])
        self.assertEqual(frappe.db.count("Restaurant Command", {"branch": self.branch}), 1)

    def test_opening_new_editor_does_not_save_any_document(self):
        before = frappe.db.count("Restaurant Command")
        context = get_editor_context()
        self.assertTrue(context["can_write"])
        self.assertTrue(context["doc"].get("__islocal"))
        self.assertEqual(frappe.db.count("Restaurant Command"), before)

    def test_same_group_can_be_assigned_to_multiple_commands_in_same_branch(self):
        first = save_command(self.payload("Cocina principal"))
        second = save_command(self.payload("Cocina de apoyo"))
        self.assertNotEqual(first["name"], second["name"])
        self.assertEqual(first["branch"], second["branch"])
        for document in (first, second):
            self.assertEqual(document["groups"][0]["item_group"], self.first_group)

    def test_group_assignment_is_exact_without_adding_descendants(self):
        created = save_command(self.payload(groups=[{"item_group": self.parent_group}]))
        self.assertEqual([row["item_group"] for row in created["groups"]], [self.parent_group])
        result = get_commands(search=self.suffix)
        row = next(row for row in result["items"] if row["name"] == created["name"])
        self.assertEqual(row["groups"], [self.parent_group])

    def test_duplicate_name_in_same_branch_is_rejected_but_other_branch_is_allowed(self):
        first = save_command(self.payload())
        with self.assertRaises(frappe.ValidationError):
            save_command(self.payload())
        second = save_command(self.payload(branch=self.other_branch))
        self.assertNotEqual(first["name"], second["name"])
        unchanged = save_command(self.payload(name=first["name"], modified=str(first["modified"])))
        self.assertEqual(unchanged["name"], first["name"])

    def test_stale_timestamp_cannot_overwrite_another_edit(self):
        created = save_command(self.payload())
        stale = deepcopy(created)
        current = frappe.get_doc("Restaurant Command", created["name"])
        current.command_name = "Cocina actualizada " + self.suffix
        current.save()
        stale["command_name"] = "Edición anterior " + self.suffix
        with self.assertRaises(frappe.TimestampMismatchError):
            save_command(stale)
        self.assertEqual(
            frappe.db.get_value("Restaurant Command", current.name, "command_name"),
            current.command_name,
        )

    def test_edit_requires_the_saved_timestamp(self):
        created = save_command(self.payload())
        with self.assertRaises(frappe.ValidationError):
            save_command(self.payload(name=created["name"], command_name="Sin marca de tiempo"))
        self.assertEqual(
            frappe.db.get_value("Restaurant Command", created["name"], "command_name"),
            created["command_name"],
        )

    def test_missing_repeated_or_unknown_groups_are_rejected(self):
        for groups in (
            [], None, "Cocina", [{}], [None], [{"item_group": ""}],
            [{"item_group": self.first_group}, {"item_group": self.first_group}],
            [{"item_group": "_Test Grupo inexistente " + self.suffix}],
        ):
            with self.subTest(groups=groups):
                with self.assertRaises(frappe.ValidationError):
                    save_command(self.payload(groups=groups))
        self.assertEqual(frappe.db.count("Restaurant Command", {"branch": self.branch}), 0)

    def test_name_branch_and_state_are_validated_on_server(self):
        for values in (
            {"command_name": " "}, {"command_name": "a" * 141}, {"branch": ""},
            {"branch": "_Test Sucursal inexistente " + self.suffix}, {"enabled": 2},
        ):
            with self.subTest(values=values):
                with self.assertRaises(frappe.ValidationError):
                    save_command(self.payload(**values))
        self.assertEqual(frappe.db.count("Restaurant Command", {"branch": self.branch}), 0)

    def test_native_form_cannot_bypass_duplicate_group_validation(self):
        document = frappe.get_doc({"doctype": "Restaurant Command", **self.payload(
            groups=[{"item_group": self.first_group}, {"item_group": self.first_group}],
        )})
        with self.assertRaises(frappe.ValidationError):
            document.insert()

    def test_payload_cannot_change_document_type_or_protected_fields(self):
        with self.assertRaises(frappe.ValidationError):
            save_command(self.payload(doctype="Sales Invoice"))
        for value in (None, [], "[]"):
            with self.subTest(value=value):
                with self.assertRaises(frappe.ValidationError):
                    save_command(value)
        created = save_command(self.payload(owner="Guest", docstatus=1))
        self.assertEqual(created["owner"], "Administrator")
        self.assertEqual(created["docstatus"], 0)

    def test_pages_are_stable_disjoint_and_search_matches_branch_and_name(self):
        created = [save_command(self.payload("Destino %02d" % index)) for index in range(7)]
        names = []
        for offset, expected_length, has_next in ((0, 3, True), (3, 3, True), (6, 1, False)):
            result = get_commands(search=self.suffix, start=offset, page_length=3)
            self.assertEqual(result["start"], offset)
            self.assertEqual(len(result["items"]), expected_length)
            self.assertEqual(result["has_next"], has_next)
            names.extend(row["name"] for row in result["items"])
        self.assertEqual(names, [document["name"] for document in created])
        self.assertEqual(len(set(names)), 7)
        exact = get_commands(search="Destino 04 " + self.suffix)
        self.assertEqual([row["name"] for row in exact["items"]], [created[4]["name"]])
        self.assertEqual(len(get_commands(search=self.branch, page_length=50)["items"]), 7)
        self.assertEqual(get_commands(search=self.suffix, start=100)["items"], [])
        self.assertEqual(get_commands(search="Sin coincidencias " + self.suffix)["items"], [])
        self.assertEqual(get_commands(search="%' OR 1=1 -- " + self.suffix)["items"], [])

    def test_invalid_search_and_paging_are_rejected(self):
        for arguments in (
            {"start": -1}, {"start": True}, {"start": 1.5}, {"start": "bad"},
            {"page_length": 0}, {"page_length": 2501}, {"page_length": False},
            {"page_length": 2.5}, {"search": "a" * 141}, {"search": None},
            {"search": {"unexpected": "value"}},
        ):
            with self.subTest(arguments=arguments):
                with self.assertRaises(frappe.ValidationError):
                    get_commands(**arguments)

    def test_guest_cannot_list_open_create_or_edit_commands(self):
        created = save_command(self.payload())
        frappe.set_user("Guest")
        for action in (
            lambda: get_commands(search=self.suffix), lambda: get_editor_context(),
            lambda: get_editor_context(created["name"]), lambda: save_command(self.payload()),
            lambda: save_command(created),
        ):
            with self.subTest(action=action):
                with self.assertRaises(frappe.PermissionError):
                    action()

    def test_manager_branch_permission_limits_read_create_and_edit(self):
        allowed = save_command(self.payload())
        restricted = save_command(self.payload("Cocina norte", branch=self.other_branch))
        user = self.make_manager()
        frappe.set_user(user)
        self.assertTrue(frappe.has_permission("Restaurant Command", "create"))
        self.assertTrue(get_editor_context(allowed["name"])["can_write"])
        result = get_commands(search=self.suffix, page_length=50)
        self.assertEqual([row["name"] for row in result["items"]], [allowed["name"]])
        self.assertFalse(get_commands(search=self.other_branch)["items"])
        with self.assertRaises(frappe.PermissionError):
            get_editor_context(restricted["name"])
        with self.assertRaises(frappe.PermissionError):
            save_command(restricted)
        with self.assertRaises(frappe.PermissionError):
            save_command(self.payload("No permitida", branch=self.other_branch))
        saved = save_command(self.payload("Permitida"))
        self.assertEqual(saved["branch"], self.branch)
        update = self.payload(name=allowed["name"], modified=str(allowed["modified"]), enabled=0)
        self.assertEqual(save_command(update)["enabled"], 0)

    def network(self, label="Red", **values):
        return self.payload(label, **{"print_mode": PRINT_MODE_NETWORK, "printer_name": "Epson cocina", **values})

    def test_print_modes_have_one_source(self):
        options = frappe.get_meta("Restaurant Command").get_field("print_mode").options.split("\n")
        self.assertEqual(tuple(options), PRINT_MODES)
        self.assertEqual(get_editor_context()["print_modes"]["options"], list(PRINT_MODES))
        with self.assertRaises(frappe.ValidationError):
            save_command(self.payload(print_mode="Impresora del navegador"))

    def test_network_printer_needs_a_local_address(self):
        for values in (
            {"printer_ip": ""}, {"printer_ip": "impresora"}, {"printer_ip": "8.8.8.8"},
            {"printer_ip": "127.0.0.1"}, {"printer_ip": "169.254.1.20"}, {"printer_ip": "0.0.0.0"},
            {"printer_ip": "192.168.1.200", "printer_port": 70000},
            {"printer_ip": "192.168.1.200", "printer_name": "a" * 141},
        ):
            with self.subTest(values=values):
                with self.assertRaises(frappe.ValidationError):
                    save_command(self.network(**values))
        saved = save_command(self.network(printer_ip=" 192.168.1.200 ", printer_port=None))
        self.assertEqual((saved["printer_ip"], saved["printer_port"], saved["printer_name"]), ("192.168.1.200", 9100, "Epson cocina"))

    def test_other_modes_keep_no_printer_address(self):
        saved = save_command(self.payload(print_mode=PRINT_MODE_SCREEN, printer_ip="192.168.1.200", printer_port=9200))
        self.assertEqual((saved["printer_ip"], saved["printer_port"]), ("", 9100))

    def test_items_only_go_to_stations_of_the_order_branch(self):
        save_command(self.payload("Barra"))
        save_command(self.payload("Barra Norte", branch=self.other_branch))
        self.assertEqual(_resolve_command_map(self.branch)[self.first_group], ["Barra " + self.suffix])
        self.assertEqual(_resolve_command_map(self.other_branch)[self.first_group], ["Barra Norte " + self.suffix])

    def test_pos_dialog_receives_each_station_with_its_branch(self):
        save_command(self.payload("Barra"))
        save_command(self.payload("Barra Norte", branch=self.other_branch))
        own = {"name": "Barra " + self.suffix, "branch": self.branch}
        other = {"name": "Barra Norte " + self.suffix, "branch": self.other_branch}
        self.assertIn(own, get_command_stations(self.branch))
        self.assertNotIn(other, get_command_stations(self.branch))
        frappe.local._restaurant_commands_cache = None
        self.assertTrue({tuple(own.items()), tuple(other.items())} <= {tuple(s.items()) for s in get_command_stations()})

    def test_sidebar_filters_narrow_the_list_and_reject_unsafe_fields(self):
        save_command(self.payload("Activa"))
        inactive = save_command(self.payload("Pausada", enabled=0))
        result = get_commands(search=self.suffix, filters=frappe.as_json([["Restaurant Command", "enabled", "=", 0]]))
        self.assertEqual([row["name"] for row in result["items"]], [inactive["name"]])
        for filters in (
            [["Restaurant Command", "groups", "=", self.first_group]],
            [["Restaurant Area", "branch", "=", self.branch]],
            [["Restaurant Command", "enabled", "in", "0"]],
        ):
            with self.subTest(filters=filters):
                with self.assertRaises(frappe.ValidationError):
                    get_commands(filters=frappe.as_json(filters))

    def test_each_station_prints_where_it_is_configured(self):
        save_command(self.payload("Pantalla", print_mode=PRINT_MODE_SCREEN))
        save_command(self.payload("Caja", print_mode=PRINT_MODE_COMPUTER, paper_width_mm="58mm"))
        save_command(self.network("Red", printer_ip="192.168.1.200"))
        order = frappe._dict(branch=self.branch, order_name="ORD-PRUEBA", table_label="Mesa 1", service_type="")
        lines = [{"qty": 1, "item_name": "Café con leche", "options_summary": "", "note": "sin azúcar"}]
        stations = {name + " " + self.suffix: lines for name in ("Pantalla", "Caja", "Red")}
        connection = MagicMock()
        with patch("restaurant.pos_settings.stations.socket.create_connection") as create_connection:
            create_connection.return_value.__enter__.return_value = connection
            jobs = _dispatch_station_print_jobs(order, stations, "2026-12-09 10:00:00")
        create_connection.assert_called_once_with(("192.168.1.200", 9100), timeout=1.5)
        self.assertIn("Café con leche".encode("cp850"), connection.sendall.call_args[0][0])
        screen, computer, network = (jobs[name + " " + self.suffix] for name in ("Pantalla", "Caja", "Red"))
        self.assertFalse(screen["browser_print"])
        self.assertTrue(computer["browser_print"])
        self.assertEqual(computer["paper_width_mm"], "58mm")
        self.assertTrue(network["dispatched_to_hardware"])
        self.assertFalse(network["browser_print"])
        with patch("restaurant.pos_settings.stations.socket.create_connection", side_effect=OSError("sin respuesta")), \
                patch("frappe.log_error") as log_error:
            failed = _dispatch_station_print_jobs(order, {"Red " + self.suffix: lines}, "2026-12-09 10:00:00")
        self.assertTrue(failed["Red " + self.suffix]["browser_print"])
        # The screen gets a plain message; the technical detail only goes to the Error Log.
        self.assertEqual(failed["Red " + self.suffix]["warning"], "No se pudo imprimir en la impresora de red.")
        log_error.assert_called_once()
        self.assertIn("Red " + self.suffix, str(log_error.call_args))

    def test_general_station_prints_only_when_the_branch_has_commands(self):
        order = frappe._dict(branch=self.other_branch, order_name="ORD-PANTALLA", table_label="", service_type="Para llevar")
        lines = [{"qty": 1, "item_name": "Café", "options_summary": "", "note": ""}]
        only_screen = _dispatch_station_print_jobs(order, {"Cocina General": lines}, "2026-12-09 10:00:00")["Cocina General"]
        self.assertEqual(only_screen["print_mode"], PRINT_MODE_SCREEN)
        self.assertFalse(only_screen["browser_print"])
        save_command(self.payload("Barra", branch=self.other_branch))
        with_commands = _dispatch_station_print_jobs(order, {"Cocina General": lines}, "2026-12-09 10:00:00")["Cocina General"]
        self.assertTrue(with_commands["browser_print"])

    def test_printed_tickets_take_a_daily_number_per_station(self):
        save_command(self.payload("Caja"))
        save_command(self.payload("Pantalla", print_mode=PRINT_MODE_SCREEN))
        caja, pantalla = "Caja " + self.suffix, "Pantalla " + self.suffix
        order = frappe._dict(name="ORD-PRUEBA", branch=self.branch, order_name="ORD", table_label="Mesa 1",
                             service_type="", kitchen_send_count=2)
        lines = [{"qty": 1, "item_name": "Café", "options_summary": "", "note": ""}]
        first = _dispatch_station_print_jobs(order, {caja: lines, pantalla: lines}, "2026-12-09 10:00:00")
        second = _dispatch_station_print_jobs(order, {caja: lines}, "2026-12-09 10:05:00")
        self.assertEqual(int(second[caja]["ticket_number"]), int(first[caja]["ticket_number"]) + 1)
        self.assertEqual(first[pantalla]["ticket_number"], "")
        other = next_station_ticket_number(self.other_branch, caja)
        self.assertEqual(other, "0001")
        text = _station_ticket_text(order, caja, lines, "2026-12-09 10:00:00", "0007", reprint=True)
        self.assertIn("COMANDA N° 0007", text)
        self.assertIn("Orden: ORD-PRUEBA · Envío 2 (REIMPRESIÓN)", text)

    def test_company_logo_prints_only_when_the_command_asks_for_it(self):
        buffer = io.BytesIO()
        Image.new("RGBA", (500, 120), (0, 0, 0, 255)).save(buffer, "PNG")
        logo = frappe.get_doc({
            "doctype": "File", "file_name": "logo-" + self.suffix + ".png", "content": buffer.getvalue(), "is_private": 0,
        }).insert()
        company = frappe.db.get_value("Company", {}, "name")
        frappe.db.set_value("Company", company, "company_logo", logo.file_url)
        save_command(self.payload("Con logo", print_logo=1))
        save_command(self.payload("Sin logo"))
        order = frappe._dict(name="ORD-LOGO", branch=self.branch, company=company, order_name="ORD", table_label="",
                             service_type="Para llevar", kitchen_send_count=1)
        lines = [{"qty": 1, "item_name": "Café", "options_summary": "", "note": ""}]
        jobs = _dispatch_station_print_jobs(
            order, {"Con logo " + self.suffix: lines, "Sin logo " + self.suffix: lines}, "2026-12-09 10:00:00"
        )
        self.assertEqual(jobs["Con logo " + self.suffix]["logo_url"], logo.file_url)
        self.assertEqual(jobs["Sin logo " + self.suffix]["logo_url"], "")
        raster = escpos_logo(logo.file_url, "58mm")
        # 280 dots wide = 35 bytes per row; 500x120 scaled to 280x67; a black image sets every bit.
        self.assertTrue(raster.startswith(b"\x1ba\x01\x1dv0\x00" + bytes((35, 0, 67, 0))))
        self.assertEqual(raster[11:11 + 35 * 67], b"\xff" * 35 * 67)
        self.assertEqual(escpos_logo("/files/no-existe.png", "80mm"), b"")

    def test_recipe_components_print_only_when_the_command_asks_for_it(self):
        save_command(self.payload("Receta", print_recipe=1))
        save_command(self.payload("Sin receta"))
        recipe = {"PLAT-PRUEBA": [{"item_name": "Carne", "qty": 0.15, "uom": "Kg"}]}
        order = frappe._dict(name="ORD-RECETA", branch=self.branch, order_name="ORD", table_label="",
                             service_type="Para llevar", kitchen_send_count=1)
        stations = {
            name + " " + self.suffix: [{"item_code": "PLAT-PRUEBA", "item_name": "Hamburguesa", "qty": 2,
                                         "options_summary": "", "note": "sin cebolla"}]
            for name in ("Receta", "Sin receta")
        }
        with patch("restaurant.orders.service.get_kitchen_recipes", return_value=recipe) as reader:
            _dispatch_station_print_jobs(order, stations, "2026-12-09 10:00:00")
        reader.assert_called_once()
        with_recipe = stations["Receta " + self.suffix][0]
        self.assertEqual(with_recipe["components"], [{"item_name": "Carne", "qty": 0.3, "uom": "Kg"}])
        self.assertNotIn("components", stations["Sin receta " + self.suffix][0])
        text = _station_ticket_text(order, "Receta", stations["Receta " + self.suffix], "2026-12-09 10:00:00", "0001")
        self.assertIn("2 x Hamburguesa\n    · 0.3 Kg Carne\n  ** sin cebolla **", text)
        with patch("restaurant.orders.service.get_kitchen_recipes") as unused:
            _dispatch_station_print_jobs(order, {"Sin receta " + self.suffix: stations["Sin receta " + self.suffix]}, "x")
        unused.assert_not_called()

    def test_patch_moves_old_print_modes(self):
        cases = (
            ("Impresora del navegador (Ticket térmico)", "", (PRINT_MODE_COMPUTER, "")),
            ("Solo KDS (Sin impresión automática)", "10.0.0.25", (PRINT_MODE_SCREEN, "")),
            ("Impresora de red directa (ESC/POS IP:Puerto)", "10.0.0.25", (PRINT_MODE_NETWORK, "10.0.0.25")),
            ("Network Printer Settings (Frappe Nativo)", "10.0.0.26", (PRINT_MODE_NETWORK, "10.0.0.26")),
            ("Impresora de red directa (ESC/POS IP:Puerto)", "8.8.8.8", (PRINT_MODE_COMPUTER, "")),
        )
        names = []
        for index, (old_mode, printer_ip, _expected) in enumerate(cases):
            name = save_command(self.payload("Antigua %d" % index))["name"]
            frappe.db.set_value("Restaurant Command", name, {"print_mode": old_mode, "printer_ip": printer_ip})
            names.append(name)
        simplify_command_print_modes.execute()
        simplify_command_print_modes.execute()
        for name, (old_mode, printer_ip, expected) in zip(names, cases):
            with self.subTest(old_mode=old_mode, printer_ip=printer_ip):
                self.assertEqual(
                    tuple(frappe.db.get_value("Restaurant Command", name, ["print_mode", "printer_ip"])), expected
                )
