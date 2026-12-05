from unittest import TestCase
from unittest.mock import Mock, patch

import frappe

from restaurant import kitchen_timing
from restaurant.restaurant.report.tiempos_de_cocina import tiempos_de_cocina as report


class TestKitchenTimesReport(TestCase):
    def test_summarizes_completed_times_per_screen_and_branch(self):
        def measurement(start, end, branch="Centro"):
            return frappe._dict(
                preparation_display="screen-id", screen_name="Cocina",
                branch=branch, started_at=start, completed_at=end,
            )

        rows = report._summarize([
            measurement("2026-11-28 23:57:00", "2026-11-29 00:04:00"),
            measurement("2026-11-29 17:10:00", "2026-11-29 17:13:00"),
            measurement("2026-11-29 17:10:00", "2026-11-29 17:12:00", "Norte"),
            measurement("2026-11-29 17:10:00", None),
            measurement("2026-11-29 17:10:00", "2026-11-29 17:09:59"),
        ])
        self.assertEqual([
            (row["screen"], row["branch"], row["completed_count"], row["average_minutes"], row["maximum_minutes"])
            for row in rows
        ], [("Cocina", "Centro", 2, 5, 7), ("Cocina", "Norte", 1, 2, 2)])

    def test_only_starts_for_matching_screen_and_new_active_batch(self):
        order = frappe._dict(name="order", branch="Centro", sent_to_kitchen_at="2026-11-29 17:10:00")
        displays = [frappe._dict(name="Main", branch="Centro"), frappe._dict(name="Other", branch="Norte")]
        eligible = [frappe._dict(name="NEW"), frappe._dict(name="OLD")]
        kds = Mock(DISPLAY="Restaurant Preparation Display")
        kds.ticket_name.return_value = "base-ticket"
        kds._ticket_contexts.return_value = [(None, eligible)]
        kds._ticket_projection.side_effect = [
            {"active_item_names": ["NEW", "OLD"], "stage_index": 0, "completed_at": None},
            {"active_item_names": ["NEW"], "stage_index": 0, "completed_at": None},
        ]
        with (
            patch("restaurant.kds", kds, create=True),
            patch.object(frappe, "get_all", return_value=displays),
            patch.object(frappe, "get_doc", return_value=displays[0]) as get_doc,
            patch.object(kitchen_timing, "_start_measurement") as start,
        ):
            kitchen_timing.record_kitchen_send(order, {"NEW"})
            start.assert_not_called()
            kitchen_timing.record_kitchen_send(order, {"NEW"})
        start.assert_called_once_with("base-ticket", "Main", order, order.sent_to_kitchen_at)
        self.assertEqual([call.args[1] for call in get_doc.call_args_list], ["Main", "Main"])

    def test_completion_uses_original_start_and_cleared_unfinished_is_abandoned(self):
        ticket = frappe._dict(name="ticket", completed_at=None, cleared_at=None)
        database = Mock()
        with (
            patch.object(kitchen_timing, "_pending_measurement", return_value=frappe._dict(name="timing", started_at="2026-11-29 17:10:00")),
            patch.object(frappe, "db", database),
        ):
            kitchen_timing.update_preparation_measurement(ticket)
            database.set_value.assert_not_called()
            ticket.completed_at = "2026-11-29 17:20:00"
            kitchen_timing.update_preparation_measurement(ticket)
            database.set_value.assert_called_once_with(kitchen_timing.MEASUREMENT, "timing", "completed_at", ticket.completed_at)
            database.set_value.reset_mock()
            ticket.completed_at = None
            ticket.cleared_at = "2026-11-29 17:19:00"
            kitchen_timing.update_preparation_measurement(ticket)
            database.set_value.assert_called_once_with(kitchen_timing.MEASUREMENT, "timing", "abandoned", 1)

    def test_a_timing_failure_never_stops_the_kitchen(self):
        database = Mock()
        database.is_deadlocked.return_value = False
        database.is_timedout.return_value = False
        with (
            patch.object(frappe, "db", database),
            patch.object(frappe, "log_error") as log_error,
            patch.object(kitchen_timing, "_pending_measurement", side_effect=ValueError("broken")),
        ):
            kitchen_timing.abandon_pending_measurement("ticket")

        database.rollback.assert_called_once_with(save_point="kitchen_timing")
        database.release_savepoint.assert_not_called()
        log_error.assert_called_once()

    def test_a_successful_timing_keeps_its_changes(self):
        database = Mock()
        with (
            patch.object(frappe, "db", database),
            patch.object(kitchen_timing, "_pending_measurement", return_value=frappe._dict(name="timing")),
        ):
            kitchen_timing.abandon_pending_measurement("ticket")

        database.set_value.assert_called_once_with(kitchen_timing.MEASUREMENT, "timing", "abandoned", 1)
        database.release_savepoint.assert_called_once_with("kitchen_timing")
        database.rollback.assert_not_called()

    def test_a_deadlock_still_reaches_the_caller(self):
        database = Mock()
        database.is_deadlocked.return_value = True
        error = RuntimeError("deadlock")
        with (
            patch.object(frappe, "db", database),
            patch.object(kitchen_timing, "_pending_measurement", side_effect=error),
            self.assertRaises(RuntimeError),
        ):
            kitchen_timing.abandon_pending_measurement("ticket")
        database.rollback.assert_not_called()


class TestKitchenOrderDetails(TestCase):
    def details(self, measurements, orders, items, permitted=True):
        report_doc = Mock()
        report_doc.is_permitted.return_value = permitted
        with (
            patch.object(frappe, "get_doc", return_value=report_doc),
            patch.object(report, "_get_measurements", return_value=measurements),
            patch.object(frappe, "get_list", return_value=orders) as get_list,
            patch.object(frappe, "get_all", return_value=items),
        ):
            rows = report.get_order_details("{}")
        return rows, get_list

    def test_lists_each_completed_order_from_the_slowest(self):
        def measurement(order, start, end):
            return frappe._dict(
                restaurant_order=order, preparation_display="screen-id", screen_name="Cocina",
                branch="Centro", started_at=start, completed_at=end,
            )

        rows, get_list = self.details(
            [
                measurement("ORD-1", "2026-12-02 12:00:00", "2026-12-02 12:04:00"),
                measurement("ORD-2", "2026-12-02 12:00:00", "2026-12-02 12:09:00"),
                measurement("ORD-3", "2026-12-02 12:00:00", "2026-12-02 11:59:00"),
            ],
            [
                frappe._dict(name="ORD-1", service_type="Para llevar", table_label=None, waiter_name="Ana"),
                frappe._dict(name="ORD-2", service_type="Comer en el local", table_label="Mesa 4", waiter_name="Luis"),
            ],
            [
                frappe._dict(parent="ORD-2", item_name="Hamburguesa", qty=2),
                frappe._dict(parent="ORD-2", item_name="Coca-cola", qty=1),
                frappe._dict(parent="ORD-1", item_name="Agua", qty=1),
            ],
        )

        self.assertEqual(
            [(row["restaurant_order"], row["minutes"], row["service_type"], row["items"]) for row in rows],
            [
                ("ORD-2", 9, "Comer en el local", ["2 × Hamburguesa", "1 × Coca-cola"]),
                ("ORD-1", 4, "Para llevar", ["1 × Agua"]),
            ],
        )
        self.assertEqual(get_list.call_args.kwargs["filters"], {"name": ["in", ["ORD-1", "ORD-2"]]})

    def test_orders_the_user_cannot_read_are_not_listed(self):
        rows, _ = self.details(
            [frappe._dict(restaurant_order="ORD-9", started_at="2026-12-02 12:00:00", completed_at="2026-12-02 12:05:00")],
            [],
            [],
        )
        self.assertEqual(rows, [])

    def test_users_without_the_report_role_are_rejected(self):
        with self.assertRaises(frappe.PermissionError):
            self.details([], [], [], permitted=False)
