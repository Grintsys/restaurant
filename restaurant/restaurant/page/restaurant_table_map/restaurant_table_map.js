frappe.pages["restaurant-table-map"].on_page_load = function (wrapper) {
	wrapper.restaurant_table_map = new RestaurantTableMapPage(wrapper);
};

frappe.pages["restaurant-table-map"].on_page_show = function (wrapper) {
	wrapper.restaurant_table_map.show();
};

const CATALOG_ITEMS = {
	tables: [
		{ subtype: "table_square_wood", label: "Mesa cuadrada", width: 90, height: 90, shape: "Cuadrada" },
		{ subtype: "table_round_wood", label: "Mesa redonda", width: 90, height: 90, shape: "Redonda" },
		{ subtype: "table_rect_wood", label: "Mesa rectangular", width: 130, height: 86, shape: "Rectangular" },
		{ subtype: "table_oval_wood", label: "Mesa ovalada", width: 130, height: 86, shape: "Ovalada" },
		{ subtype: "table_court_blue", label: "Cancha azul", width: 96, height: 96, shape: "Cancha azul" },
		{ subtype: "table_court_soccer", label: "Cancha fútbol", width: 96, height: 96, shape: "Cancha fútbol" },
		{ subtype: "table_court_basket", label: "Cancha básquetbol", width: 96, height: 96, shape: "Cancha básquetbol" },
	],
	chairs: [
		{ subtype: "chair_wood", label: "Silla comedor", width: 48, height: 48 },
		{ subtype: "chair_armchair_red", label: "Butaca roja", width: 54, height: 54 },
		{ subtype: "chair_stool_orange", label: "Taburete naranja", width: 44, height: 44 },
	],
	decor: [
		{ subtype: "decor_palm", label: "Palmera en maceta", width: 86, height: 86 },
		{ subtype: "decor_fern", label: "Planta decorativa", width: 74, height: 74 },
		{ subtype: "decor_wall_h", label: "Muro horizontal", width: 160, height: 24 },
		{ subtype: "decor_wall_v", label: "Muro vertical", width: 24, height: 160 },
		{ subtype: "decor_wall_corner", label: "Esquina de muro", width: 88, height: 88 },
		{ subtype: "decor_door", label: "Puerta abatible", width: 88, height: 88 },
		{ subtype: "decor_restroom", label: "Señal baños", width: 64, height: 64 },
		{ subtype: "decor_label", label: "Texto de zona", width: 120, height: 42 },
	],
};

class RestaurantTableMapPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		$(wrapper).addClass("restaurant-table-map-page");
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Mapa de Mesas",
			single_column: false,
		});
		this.root = $(frappe.render_template("restaurant_table_map")).appendTo(this.page.body)[0];
		frappe.restaurant_list.setupPageHead({
			page: this.page,
			doctype: "Restaurant Area",
			viewLabel: "Vista de mapa",
			viewIcon: "map",
			onRefresh: () => this.confirmDiscard(() => this.loadContext(this.area ? this.area.name : null)),
		});
		this.mode = "design";
		this.activeModalTab = "tables";
		this.modalOpen = false;
		this.selectedId = null;
		this.dirty = false;
		this.elements = [];
		this.tables = [];
		this.areas = [];
		this.area = null;
		this.permissions = {};
		this.dragState = null;
		this.listFilters = [];

		this.root.addEventListener("click", (event) => this.handleClick(event));
		this.root.addEventListener("change", (event) => this.handleChange(event));
		this.root.addEventListener("input", (event) => this.handleInput(event));
		this.root.addEventListener("pointerdown", (event) => this.handlePointerDown(event));
		window.addEventListener("pointermove", (event) => this.handlePointerMove(event));
		window.addEventListener("pointerup", () => this.handlePointerUp());
	}

	escape(value) {
		return frappe.utils.escape_html(String(value == null ? "" : value));
	}

	async show() {
		const route = frappe.get_route();
		const requestedArea = route[1] || (this.area ? this.area.name : null);
		this.ensureSidebar();
		await this.loadContext(requestedArea);
	}

	confirmDiscard(apply) {
		if (this.dirty) {
			frappe.confirm("Tienes cambios sin guardar en el mapa. ¿Continuar y descartarlos?", apply);
		} else {
			apply();
		}
	}

	ensureSidebar() {
		if (!this.sidebarReady) {
			// Native "Filter By" sidebar: it narrows the areas offered in the area selector.
			this.sidebarReady = frappe.restaurant_list.mountSidebar({
				page: this.page,
				doctype: "Restaurant Area",
				onChange: (filters) => this.confirmDiscard(() => {
					this.listFilters = filters;
					this.loadContext(this.area ? this.area.name : null);
				}),
			});
		}
		return this.sidebarReady;
	}

	async loadContext(areaName = null) {
		this.root.innerHTML = frappe.leaf_loader
			? `<div class="rtm-empty-state">${frappe.leaf_loader.html("Cargando mapa de mesas…")}</div>`
			: '<div class="rtm-empty-state" role="status">Cargando mapa de mesas…</div>';
		try {
			const res = await frappe.call({
				method: "restaurant.tables.table_management.get_map_context",
				args: { area_name: areaName, filters: JSON.stringify(this.listFilters) },
			});
			const data = res.message || {};
			this.areas = data.areas || [];
			this.area = data.area || null;
			this.elements = Array.isArray(data.elements) ? data.elements : [];
			this.tables = Array.isArray(data.tables) ? data.tables : [];
			this.permissions = data.permissions || {};
			this.dirty = false;
			if (this.selectedId && !this.elements.some((el) => el.id === this.selectedId)) {
				this.selectedId = this.elements[0]?.id || null;
			} else if (!this.selectedId && this.elements.length) {
				this.selectedId = this.elements[0].id;
			}
			this.render();
		} catch (error) {
			this.root.innerHTML = '<div class="rtm-empty-state" role="alert"><h2>No fue posible cargar el mapa</h2><p>Verifica tus permisos e inténtalo nuevamente.</p></div>';
		}
	}

	selectedElement() {
		return this.elements.find((el) => el.id === this.selectedId) || null;
	}

	tableByName(tableName) {
		if (!tableName) return null;
		return this.tables.find((row) => row.name === tableName) || null;
	}

	statusSummary() {
		const counts = { Disponible: 0, Ocupada: 0, Reservada: 0 };
		for (const row of this.tables) {
			if (counts[row.status] !== undefined) counts[row.status] += 1;
		}
		return counts;
	}

	render() {
		if (!this.areas.length || !this.area) {
			this.root.innerHTML = `
				<div class="rtm-empty-state">
					${this.listFilters.length ? `
					<h2>No hay áreas con estos filtros</h2>
					<p>Quita los filtros del panel izquierdo para ver todas las áreas.</p>` : `
					<h2>Aún no hay áreas registradas</h2>
					<p>Crea primero un área o salón (por ejemplo, Salón Principal o Terraza) para diseñar su mapa de mesas.</p>`}
					${this.permissions.can_create_area ? '<button type="button" class="rtm-btn rtm-btn-sky" data-action="new-area">+ NUEVA ÁREA</button>' : ""}
				</div>
			`;
			return;
		}

		const canEdit = Boolean(this.permissions.can_write_area);
		const selected = this.selectedElement();
		const widthVal = selected ? selected.width : 90;
		const heightVal = selected ? selected.height : 90;
		const rotationVal = selected ? selected.rotation : 0;
		const counts = this.statusSummary();

		this.root.className = `rtm-app ${this.mode === "operational" ? "is-operational" : ""}`;
		this.root.innerHTML = `
			<header class="rtm-header">
				<div class="rtm-title-group">
					<div class="rtm-status-counters" aria-label="Resumen de estado de mesas">
						<span class="rtm-counter-pill" title="Mesas disponibles"><span class="rtm-counter-dot" style="background:#22c55e"></span>${counts.Disponible} disponibles</span>
						<span class="rtm-counter-pill" title="Mesas ocupadas"><span class="rtm-counter-dot" style="background:#15803d"></span>${counts.Ocupada} ocupadas</span>
						<span class="rtm-counter-pill" title="Mesas reservadas"><span class="rtm-counter-dot" style="background:#ef4444"></span>${counts.Reservada} reservadas</span>
					</div>
				</div>
				<div class="rtm-header-right">
					<div class="rtm-mode-switch" role="tablist" aria-label="Modo del mapa">
						<button type="button" class="rtm-mode-btn ${this.mode === "design" ? "is-active" : ""}" data-action="set-mode" data-mode="design">Editor del mapa</button>
						<button type="button" class="rtm-mode-btn ${this.mode === "operational" ? "is-active" : ""}" data-action="set-mode" data-mode="operational">Vista operativa</button>
					</div>
					<button type="button" class="rtm-btn rtm-btn-outline" data-action="open-area-editor">Configurar área (${this.tables.length} mesas)</button>
					<button type="button" class="rtm-btn rtm-btn-outline" data-action="open-table-list">Catálogo de mesas</button>
				</div>
			</header>

			<div class="rtm-topbar">
				<div class="rtm-area-picker">
					<select class="rtm-area-select" data-role="area-select" aria-label="Seleccionar área del restaurante">
						${this.areas.map((item) => `<option value="${this.escape(item.name)}" ${item.name === this.area.name ? "selected" : ""}>${this.escape(item.area_name)}</option>`).join("")}
					</select>
					${this.permissions.can_create_area ? '<button type="button" class="rtm-btn rtm-btn-sky" data-action="new-area">+ NUEVO</button>' : ""}
				</div>
				<div class="rtm-top-actions">
					${canEdit && this.mode === "design" ? `
						<button type="button" class="rtm-btn rtm-btn-clear" data-action="clear-map">${this.iconSvg("refresh")} LIMPIAR</button>
						<button type="button" class="rtm-btn rtm-btn-save" data-action="save-map">${this.iconSvg("save")} GUARDAR</button>
					` : ""}
				</div>
			</div>

			<div class="rtm-designer-frame">
				<div class="rtm-props-bar">
					<div>
						<button type="button" class="rtm-add-element-btn" data-action="open-catalog" ${canEdit ? "" : "disabled"}>AGREGAR ELEMENTO</button>
					</div>
					<div class="rtm-dimensions-group">
						<label class="rtm-dim-input">
							<span>Ancho</span>
							<input type="number" min="24" max="600" value="${widthVal}" data-prop="width" aria-label="Ancho del elemento" ${selected && canEdit ? "" : "disabled"}/>
						</label>
						<label class="rtm-dim-input">
							<span>Alto</span>
							<input type="number" min="24" max="600" value="${heightVal}" data-prop="height" aria-label="Alto del elemento" ${selected && canEdit ? "" : "disabled"}/>
						</label>
					</div>
					<div class="rtm-rotation-group">
						<span class="rtm-rotation-title">Rotación</span>
						<div class="rtm-rotation-Quick">
							<button type="button" class="rtm-rot-btn" data-action="rotate-quick" data-angle="270" title="270°" ${selected && canEdit ? "" : "disabled"}>&lt;</button>
							<button type="button" class="rtm-rot-btn" data-action="rotate-quick" data-angle="0" title="0°" ${selected && canEdit ? "" : "disabled"}>^</button>
							<button type="button" class="rtm-rot-btn" data-action="rotate-quick" data-angle="180" title="180°" ${selected && canEdit ? "" : "disabled"}>v</button>
							<button type="button" class="rtm-rot-btn" data-action="rotate-quick" data-angle="90" title="90°" ${selected && canEdit ? "" : "disabled"}>&gt;</button>
						</div>
						<div class="rtm-Slider-box">
							<input type="range" min="0" max="360" value="${rotationVal}" data-prop="rotation" aria-label="Rotación del elemento" ${selected && canEdit ? "" : "disabled"}/>
						</div>
					</div>
				</div>

				<div class="rtm-canvas-wrap">
					<div class="rtm-canvas ${frappe.restaurant_floor.cssClass(this.area.floor_background)}" style="${frappe.restaurant_floor.imageStyle(this.area.floor_background, this.area.floor_image)}" data-role="canvas">
						${this.elements.map((el) => this.renderCanvasElement(el, canEdit)).join("")}
					</div>
				</div>
			</div>

			<div class="rtm-footer-bar">
				<span>Área activa: <strong>${this.escape(this.area.area_name)}</strong> · Sucursal: <strong>${this.escape(this.area.branch)}</strong> · Fondo: <strong>${this.escape(this.area.floor_background || frappe.restaurant_floor.DEFAULT)}</strong></span>
				<span>${this.dirty ? "● Cambios pendientes de guardar" : "✓ Diseño sincronizado"}</span>
			</div>

			${this.modalOpen ? this.renderCatalogModal() : ""}
		`;
	}

	renderCanvasElement(el, canEdit) {
		const isSelected = el.id === this.selectedId;
		const linkedTable = el.category === "tables" ? this.tableByName(el.table_name) : null;
		const isRound = el.subtype === "table_round_wood";

		let overlayHtml = "";
		if (el.category === "tables") {
			if (this.mode === "operational") {
				const status = linkedTable ? linkedTable.status : "Disponible";
				const label = linkedTable ? linkedTable.table_number : "?";
				const seats = linkedTable ? `${linkedTable.seats}p` : "Sin asignar";
				overlayHtml = `
					<div class="rtm-op-badge status-${this.escape(status)} ${isRound ? "is-round" : ""}" data-action="op-table-click" data-id="${this.escape(el.id)}">
						<strong>${this.escape(label)}</strong>
						<span>${this.escape(seats)} · ${this.escape(status)}</span>
					</div>
				`;
			} else {
				const btnLabel = linkedTable
					? `MESA ${this.escape(linkedTable.table_number)}<small>${Number(linkedTable.seats) || 4} asientos · ${this.escape(linkedTable.status)}</small>`
					: "ASIGNAR MESA";
				overlayHtml = `
					<button type="button" class="rtm-assign-btn ${linkedTable ? "is-assigned" : ""}" data-action="assign-table" data-id="${this.escape(el.id)}">
						${btnLabel}
					</button>
				`;
			}
		}

		return `
			<div class="rtm-element ${isSelected ? "is-selected" : ""}"
				data-element-id="${this.escape(el.id)}"
				style="left:${Number(el.x) || 0}px;top:${Number(el.y) || 0}px;width:${Number(el.width) || 90}px;height:${Number(el.height) || 90}px;">
				${canEdit ? `
					<div class="rtm-el-controls">
						<button type="button" class="rtm-el-radio" data-action="select-element" data-id="${this.escape(el.id)}" aria-label="Seleccionar elemento"></button>
						<button type="button" class="rtm-el-delete" data-action="delete-element" data-id="${this.escape(el.id)}" aria-label="Eliminar elemento">${this.iconSvg("trash")}</button>
					</div>
				` : ""}
				<div class="rtm-element-art" style="transform:rotate(${Number(el.rotation) || 0}deg)">
					${frappe.restaurant_floor.artwork(el.subtype, el.label)}
				</div>
				${overlayHtml}
			</div>
		`;
	}

	renderCatalogModal() {
		const tabTitles = {
			tables: "Mesas",
			chairs: "Sillas",
			decor: "Decoración",
			backgrounds: "Fondos",
		};
		const currentTab = this.activeModalTab || "tables";
		let gridContent = "";
		if (currentTab === "backgrounds") {
			gridContent = frappe.restaurant_floor.backgrounds.map((bg) => `
				<button type="button" class="rtm-catalog-item ${this.area.floor_background === bg.value ? "is-selected" : ""}" data-action="choose-background" data-bg="${this.escape(bg.value)}">
					<div class="rtm-bg-swatch rtm-canvas ${bg.css}" style="min-width:0;height:78px;${frappe.restaurant_floor.imageStyle(bg.value, this.area.floor_image)}"></div>
					<span>${this.escape(bg.value)}</span>
				</button>
			`).join("");
		} else {
			const list = CATALOG_ITEMS[currentTab] || [];
			gridContent = list.map((item) => `
				<button type="button" class="rtm-catalog-item" data-action="add-catalog-item" data-category="${this.escape(currentTab)}" data-subtype="${this.escape(item.subtype)}">
					<div class="rtm-catalog-thumb">${frappe.restaurant_floor.artwork(item.subtype, "Zona")}</div>
					<span>${this.escape(item.label)}</span>
				</button>
			`).join("");
		}

		return `
			<div class="rtm-modal-backdrop" data-action="close-modal-backdrop">
				<div class="rtm-modal" role="dialog" aria-modal="true" aria-label="Seleccione un Elemento">
					<header class="rtm-modal-header">
						<h2>Seleccione un Elemento</h2>
						<button type="button" class="rtm-modal-close" data-action="close-modal" aria-label="Cerrar">&times;</button>
					</header>
					<nav class="rtm-modal-tabs" aria-label="Categorías de elementos">
						<button type="button" class="rtm-tab-btn ${currentTab === "tables" ? "is-active" : ""}" data-action="modal-tab" data-tab="tables">MESAS</button>
						<button type="button" class="rtm-tab-btn ${currentTab === "chairs" ? "is-active" : ""}" data-action="modal-tab" data-tab="chairs">SILLAS</button>
						<button type="button" class="rtm-tab-btn ${currentTab === "decor" ? "is-active" : ""}" data-action="modal-tab" data-tab="decor">DECORACIÓN</button>
						<button type="button" class="rtm-tab-btn ${currentTab === "backgrounds" ? "is-active" : ""}" data-action="modal-tab" data-tab="backgrounds">FONDOS</button>
					</nav>
					<div class="rtm-modal-body">
						<h3 class="rtm-modal-section-title">${tabTitles[currentTab]}</h3>
						<div class="rtm-catalog-grid">${gridContent}</div>
					</div>
					<footer class="rtm-modal-footer">
						<button type="button" class="rtm-modal-close-pill" data-action="close-modal">CERRAR</button>
					</footer>
				</div>
			</div>
		`;
	}

	iconSvg(name) {
		const paths = {
			trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6v14h12V6"/>',
			refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
			save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/>',
		};
		return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:14px;height:14px">${paths[name] || ""}</svg>`;
	}

	addCatalogElement(category, subtype) {
		const list = CATALOG_ITEMS[category] || [];
		const spec = list.find((item) => item.subtype === subtype);
		if (!spec) return;
		const offset = (this.elements.length % 7) * 26;
		const newEl = {
			id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
			category,
			subtype,
			x: 60 + offset,
			y: 60 + offset,
			width: spec.width || 90,
			height: spec.height || 90,
			rotation: 0,
		};
		if (subtype === "decor_label") {
			newEl.label = "Zona";
		}
		this.elements.push(newEl);
		this.selectedId = newEl.id;
		this.modalOpen = false;
		this.dirty = true;
		this.render();
	}

	openAssignTableDialog(elementId) {
		const el = this.elements.find((item) => item.id === elementId);
		if (!el || el.category !== "tables") return;
		const spec = CATALOG_ITEMS.tables.find((item) => item.subtype === el.subtype);
		const defaultShape = spec ? spec.shape : "Cuadrada";

		const usedTableNames = new Set(
			this.elements
				.filter((item) => item.id !== el.id && item.table_name)
				.map((item) => item.table_name)
		);
		const availableTables = this.tables.filter((row) => !usedTableNames.has(row.name));
		const currentTable = this.tableByName(el.table_name);
		const nextNumber = String(this.tables.length + 1);

		const optionsList = [
			{ label: "➕ Crear una mesa nueva para esta posición", value: "__new__" },
			...availableTables.map((row) => ({
				label: `Mesa ${row.table_number} (${row.seats} asientos · ${row.status})`,
				value: row.name,
			})),
		];

		const initialValue = currentTable ? currentTable.name : (availableTables[0]?.name || "__new__");
		const initialTable = this.tableByName(initialValue);
		let dialog = null;
		dialog = new frappe.ui.Dialog({
			title: currentTable ? `Mesa asignada: Mesa ${currentTable.table_number}` : "Asignar mesa al plano",
			fields: [
				{
					fieldname: "assignment_mode",
					fieldtype: "Select",
					label: "Seleccionar mesa del área o crear nueva",
					// Frappe's Select shows each label and keeps its value, so the default really selects the table.
					options: optionsList,
					default: initialValue,
					reqd: 1,
					onchange: () => {
						if (!dialog) return;
						const chosen = this.tableByName(dialog.get_value("assignment_mode"));
						dialog.set_value("table_number", chosen ? chosen.table_number : nextNumber);
						dialog.set_value("seats", chosen ? chosen.seats : 4);
						dialog.set_value("status", chosen ? chosen.status : "Disponible");
					},
				},
				{
					fieldname: "table_number",
					fieldtype: "Data",
					label: "Número o código de mesa",
					default: initialTable ? initialTable.table_number : nextNumber,
					reqd: 1,
				},
				{
					fieldname: "seats",
					fieldtype: "Int",
					label: "Capacidad (asientos)",
					default: initialTable ? initialTable.seats : 4,
					reqd: 1,
				},
				{
					fieldname: "status",
					fieldtype: "Select",
					label: "Estado operativo",
					options: "Disponible\nOcupada\nReservada\nInactiva",
					default: initialTable ? initialTable.status : "Disponible",
					reqd: 1,
				},
			],
			primary_action_label: "Asignar a esta ubicación",
			primary_action: async (values) => {
				if (values.assignment_mode === "__new__") {
					const res = await frappe.call({
						method: "restaurant.tables.table_management.save_table",
						args: {
							document: {
								doctype: "Restaurant Table",
								restaurant_area: this.area.name,
								table_number: values.table_number,
								seats: values.seats,
								shape: defaultShape,
								status: values.status,
							},
						},
						freeze: true,
						freeze_message: "Creando y vinculando mesa…",
					});
					if (res && res.message) {
						this.tables = res.message.tables || [];
						el.table_name = res.message.table.name;
					}
				} else {
					const existing = this.tableByName(values.assignment_mode);
					if (existing && (
						String(existing.table_number) !== String(values.table_number) ||
						Number(existing.seats) !== Number(values.seats) ||
						existing.status !== values.status
					)) {
						const res = await frappe.call({
							method: "restaurant.tables.table_management.save_table",
							args: {
								document: {
									doctype: "Restaurant Table",
									name: existing.name,
									modified: existing.modified,
									restaurant_area: this.area.name,
									table_number: values.table_number,
									seats: values.seats,
									shape: defaultShape,
									status: values.status,
								},
							},
							freeze: true,
							freeze_message: "Actualizando mesa…",
						});
						if (res && res.message) {
							this.tables = res.message.tables || [];
						}
					}
					el.table_name = values.assignment_mode;
				}
				this.dirty = true;
				dialog.hide();
				this.render();
			},
		});

		dialog.show();
	}

	openOperationalStatusDialog(elementId) {
		const el = this.elements.find((item) => item.id === elementId);
		if (!el || !el.table_name) {
			frappe.msgprint("Esta mesa aún no tiene un número asignado. Cambia al «Editor del mapa» y haz clic en ASIGNAR MESA.");
			return;
		}
		const table = this.tableByName(el.table_name);
		if (!table) return;
		const dialog = new frappe.ui.Dialog({
			title: `Mesa ${table.table_number} (${table.seats} asientos)`,
			fields: [
				{
					fieldname: "status",
					fieldtype: "Select",
					label: "Estado de la mesa",
					options: "Disponible\nOcupada\nReservada\nInactiva",
					default: table.status,
					reqd: 1,
				},
			],
			primary_action_label: "Actualizar estado",
			primary_action: async (values) => {
				const res = await frappe.call({
					method: "restaurant.tables.table_management.update_table_status",
					args: { table_name: table.name, status: values.status },
					freeze: true,
					freeze_message: "Actualizando estado…",
				});
				if (res && res.message) {
					this.tables = res.message.tables || [];
					frappe.show_alert({ message: `Mesa ${table.table_number}: ${values.status}`, indicator: "green" });
					dialog.hide();
					this.render();
				}
			},
		});
		dialog.show();
	}

	async saveMap() {
		if (!this.area || this.savingMap) return;
		this.savingMap = true;
		const saveBtn = this.root?.querySelector('[data-action="save-map"]');
		if (saveBtn) saveBtn.disabled = true;
		try {
			const res = await frappe.call({
				method: "restaurant.tables.table_management.save_area_map",
				args: {
					area_name: this.area.name,
					floor_background: this.area.floor_background || frappe.restaurant_floor.DEFAULT,
					elements: JSON.stringify(this.elements),
					area_modified: this.area.modified,
				},
				freeze: true,
				freeze_message: "Guardando mapa de mesas…",
			});
			if (res && res.message) {
				this.area = res.message.area;
				this.elements = res.message.elements || [];
				this.tables = res.message.tables || [];
				this.dirty = false;
				frappe.show_alert({ message: "Mapa de mesas guardado", indicator: "green" });
				this.render();
			}
		} finally {
			this.savingMap = false;
			if (saveBtn && saveBtn.isConnected) saveBtn.disabled = false;
		}
	}

	clearMap() {
		if (!this.elements.length) return;
		frappe.confirm("¿Deseas limpiar todos los elementos visuales de este mapa?", () => {
			this.elements = [];
			this.selectedId = null;
			this.dirty = true;
			this.render();
		});
	}

	handleClick(event) {
		const actionEl = event.target.closest("[data-action]");
		if (!actionEl) return;
		const action = actionEl.dataset.action;

		if (action === "new-area") {
			frappe.set_route("restaurant-location", "new");
			return;
		}
		if (action === "open-area-editor" && this.area) {
			frappe.set_route("restaurant-location", this.area.name);
			return;
		}
		if (action === "open-table-list") {
			frappe.set_route("List", "Restaurant Table", { restaurant_area: this.area?.name });
			return;
		}
		if (action === "set-mode") {
			this.mode = actionEl.dataset.mode || "design";
			this.render();
			return;
		}
		if (action === "open-catalog") {
			this.modalOpen = true;
			this.render();
			return;
		}
		if (action === "close-modal" || (action === "close-modal-backdrop" && event.target === actionEl)) {
			this.modalOpen = false;
			this.render();
			return;
		}
		if (action === "modal-tab") {
			this.activeModalTab = actionEl.dataset.tab || "tables";
			this.render();
			return;
		}
		if (action === "add-catalog-item") {
			this.addCatalogElement(actionEl.dataset.category, actionEl.dataset.subtype);
			return;
		}
		if (action === "choose-background" && this.area) {
			if (actionEl.dataset.bg === frappe.restaurant_floor.CUSTOM_IMAGE && !this.area.floor_image) {
				frappe.msgprint("Primero sube la imagen del piso en la ficha del área (Áreas → Fondo del piso → Imagen propia).");
				return;
			}
			this.area.floor_background = actionEl.dataset.bg || frappe.restaurant_floor.DEFAULT;
			this.modalOpen = false;
			this.dirty = true;
			this.render();
			return;
		}
		if (action === "select-element") {
			this.selectedId = actionEl.dataset.id;
			this.render();
			return;
		}
		if (action === "delete-element") {
			const id = actionEl.dataset.id;
			frappe.confirm(
				"¿Deseas quitar este elemento del mapa de mesas? Recuerda pulsar GUARDAR para aplicar el cambio.",
				() => {
					this.elements = this.elements.filter((el) => el.id !== id);
					if (this.selectedId === id) {
						this.selectedId = this.elements[0]?.id || null;
					}
					this.dirty = true;
					this.render();
				}
			);
			return;
		}
		if (action === "assign-table") {
			this.openAssignTableDialog(actionEl.dataset.id);
			return;
		}
		if (action === "op-table-click") {
			this.openOperationalStatusDialog(actionEl.dataset.id);
			return;
		}
		if (action === "rotate-quick") {
			const selected = this.selectedElement();
			if (!selected) return;
			selected.rotation = Number(actionEl.dataset.angle) || 0;
			this.dirty = true;
			this.render();
			return;
		}
		if (action === "clear-map") {
			this.clearMap();
			return;
		}
		if (action === "save-map") {
			this.saveMap();
		}
	}

	handleChange(event) {
		if (event.target.matches('[data-role="area-select"]')) {
			const nextArea = event.target.value;
			frappe.set_route("restaurant-table-map", nextArea);
			this.loadContext(nextArea);
		}
	}

	handleInput(event) {
		const prop = event.target.dataset.prop;
		if (!prop) return;
		const selected = this.selectedElement();
		if (!selected) return;
		const val = Number(event.target.value);
		if (prop === "width" || prop === "height") {
			selected[prop] = Math.max(24, Math.min(600, val || 90));
		} else if (prop === "rotation") {
			selected.rotation = ((val % 360) + 360) % 360;
		}
		this.dirty = true;
		const node = this.root.querySelector(`[data-element-id="${CSS.escape(selected.id)}"]`);
		if (node) {
			node.style.width = `${selected.width}px`;
			node.style.height = `${selected.height}px`;
			const art = node.querySelector(".rtm-element-art");
			if (art) art.style.transform = `rotate(${selected.rotation}deg)`;
		}
	}

	handlePointerDown(event) {
		if (this.mode !== "design" || !this.permissions.can_write_area) return;
		if (event.target.closest("button")) return;
		const elementNode = event.target.closest("[data-element-id]");
		if (!elementNode) return;
		const id = elementNode.dataset.elementId;
		const el = this.elements.find((item) => item.id === id);
		if (!el) return;

		this.selectedId = id;
		const canvas = this.root.querySelector('[data-role="canvas"]');
		const rect = canvas.getBoundingClientRect();
		this.dragState = {
			id,
			startX: event.clientX,
			startY: event.clientY,
			origX: el.x,
			origY: el.y,
			maxX: Math.max(0, rect.width - el.width),
			maxY: Math.max(0, rect.height - el.height),
			node: elementNode,
		};
		this.root.querySelectorAll(".rtm-element").forEach((n) => n.classList.toggle("is-selected", n === elementNode));
		const widthInput = this.root.querySelector('[data-prop="width"]');
		const heightInput = this.root.querySelector('[data-prop="height"]');
		const rotInput = this.root.querySelector('[data-prop="rotation"]');
		if (widthInput) { widthInput.disabled = false; widthInput.value = el.width; }
		if (heightInput) { heightInput.disabled = false; heightInput.value = el.height; }
		if (rotInput) { rotInput.disabled = false; rotInput.value = el.rotation; }
	}

	handlePointerMove(event) {
		if (!this.dragState) return;
		const el = this.elements.find((item) => item.id === this.dragState.id);
		if (!el) return;
		const dx = event.clientX - this.dragState.startX;
		const dy = event.clientY - this.dragState.startY;
		el.x = Math.round(Math.max(0, Math.min(this.dragState.maxX, this.dragState.origX + dx)));
		el.y = Math.round(Math.max(0, Math.min(this.dragState.maxY, this.dragState.origY + dy)));
		this.dragState.node.style.left = `${el.x}px`;
		this.dragState.node.style.top = `${el.y}px`;
		this.dirty = true;
	}

	handlePointerUp() {
		this.dragState = null;
	}
}

