"""Audit log policy (decision 005): a supervisor authorization is not saved without its audit entry."""

from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant import pos_auth

AUDIT = "Restaurant Audit Log"
real_get_doc = frappe.get_doc


def failing_audit_insert(*args, **kwargs):
    doc = real_get_doc(*args, **kwargs)
    if doc.doctype == AUDIT:
        def fail(*_args, **_kwargs):
            raise frappe.ValidationError("audit table unavailable")
        doc.insert = fail
    return doc


class TestAuditLogPolicy(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        frappe.db.savepoint("audit_policy_test")

    def tearDown(self):
        frappe.db.rollback(save_point="audit_policy_test")
        super().tearDown()

    def test_supervisor_authorization_is_recorded(self):
        op_id = pos_auth.log_restaurant_audit("Descuento sobre el límite", "Prueba", supervisor_user="Administrator")
        self.assertTrue(frappe.db.exists(AUDIT, {"operation_id": op_id, "result": "Autorizado"}))

    def test_supervisor_authorization_fails_when_its_entry_cannot_be_saved(self):
        with patch.object(pos_auth, "deferred_insert") as queued, patch("frappe.get_doc", side_effect=failing_audit_insert):
            with self.assertRaisesRegex(frappe.ValidationError, "no se guardó"):
                pos_auth.log_restaurant_audit("Cancelar orden completa", "Prueba", supervisor_user="Administrator")
        # The failure notice is queued outside the transaction, so the rollback does not erase it.
        self.assertEqual(queued.call_args.args[0], "Error Log")

    def test_an_entry_without_supervisor_never_stops_the_operation(self):
        with patch.object(pos_auth, "deferred_insert") as queued, patch("frappe.get_doc", side_effect=failing_audit_insert):
            pos_auth.log_restaurant_audit("Reimprimir comandas", "Prueba")
        self.assertEqual(queued.call_args.args[0], "Error Log")

    def test_a_rejected_attempt_survives_the_rollback_of_its_request(self):
        from frappe.deferred_insert import save_to_db

        frappe.db.savepoint("before_rejection")
        op_id = pos_auth.log_restaurant_audit("Cancelar orden completa", "PIN incorrecto", result="Rechazado")
        frappe.db.rollback(save_point="before_rejection")  # what Frappe does when the caller throws
        self.assertFalse(frappe.db.exists(AUDIT, {"operation_id": op_id}))

        save_to_db()  # Frappe's hourly job that writes the queued entries
        self.assertTrue(frappe.db.exists(AUDIT, {"operation_id": op_id, "result": "Rechazado"}))
