frappe.ui.form.on("Restaurant Preparation Display", {
    refresh(frm) {
        if (!frm.is_new()) {
            frm.add_custom_button(__("Abrir monitor de cocina"), () => {
                frappe.route_options = { display: frm.doc.name, view: "preparation" };
                frappe.set_route("restaurant-kds");
            });
        }
    },
});

(() => {
	const TEMPLATE = "restaurant_preparation_display_help";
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
	frappe.ui.form.on("Restaurant Preparation Display", {
		refresh(frm) {
			render_help(frm);
		},
	});
})();
