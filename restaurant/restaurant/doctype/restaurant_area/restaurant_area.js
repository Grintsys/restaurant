// The native form remains available for import, permissions, and maintenance.
frappe.ui.form.on("Restaurant Area", {
    setup(frm) {
        frm.set_query("waiter", () => ({
            filters: { status: "Active", designation: "Mesero", branch: frm.doc.branch },
        }));
    },
    refresh(frm) {
        frm.add_custom_button(__("Abrir diseño de áreas"), () => {
            frappe.set_route("restaurant-location", frm.is_new() ? "new" : frm.doc.name);
        });
    },
    branch(frm) {
        frm.set_value("waiter", null);
    },
});

(() => {
	const TEMPLATE = "restaurant_area_help";
	function render_help(frm) {
		if (!frm || !frm.body || !frappe.templates || !frappe.templates[TEMPLATE]) {
			return;
		}
		const $target = frm.body;
		if ($target.find(`.leaf-form-help-panel[data-help-template="${TEMPLATE}"]`).length) {
			return;
		}
		$target.find(".leaf-form-help-panel").remove();
		const html = frappe.render_template(TEMPLATE, {});
		$(`
			<div class="leaf-form-help-panel" data-help-template="${TEMPLATE}" style="margin-top: 16px; padding: 20px 24px; background-color: var(--card-bg, #ffffff); border: 1px solid var(--border-color, #e2e8f0); border-radius: var(--border-radius-md, 8px); color: var(--text-color, #1f272e);">
				${html}
			</div>
		`).appendTo($target);
	}
	frappe.ui.form.on("Restaurant Area", {
		refresh(frm) {
			render_help(frm);
		},
	});
})();
