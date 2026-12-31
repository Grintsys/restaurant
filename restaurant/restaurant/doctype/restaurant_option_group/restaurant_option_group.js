// This catalog stores configuration only; it never changes sales or stock.
frappe.ui.form.on("Restaurant Option Group", {});

(() => {
	const TEMPLATE = "restaurant_option_group_help";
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
	frappe.ui.form.on("Restaurant Option Group", {
		refresh(frm) {
			render_help(frm);
		},
	});
})();
