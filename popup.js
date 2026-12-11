// GT_DEFAULT_SETTINGS, GT_ROLES, GT_ROLE_PRESETS and GT_ROLE_SHAPES come from shared.js.
const api = globalThis.browser ?? globalThis.chrome;

document.addEventListener("DOMContentLoaded", async () => {
	const settings = await api.storage.sync.get(GT_DEFAULT_SETTINGS);

	document.getElementById("version").textContent = `v${api.runtime.getManifest().version}`;
	setUpTabs();
	setUpToggles(settings);
	setUpRoleColors(settings.roleColors);
});

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function setUpTabs() {
	const tabs = [...document.querySelectorAll('[role="tab"]')];

	function select(tab, focus = false) {
		for (const t of tabs) {
			const selected = t === tab;
			t.setAttribute("aria-selected", String(selected));
			t.tabIndex = selected ? 0 : -1;
			document.getElementById(t.getAttribute("aria-controls")).hidden = !selected;
		}
		if (focus) tab.focus();
		localStorage.setItem("genius-tweaks-tab", tab.id);
	}

	tabs.forEach((tab, i) => {
		tab.addEventListener("click", () => select(tab));
		tab.addEventListener("keydown", (event) => {
			if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
			const step = event.key === "ArrowRight" ? 1 : -1;
			select(tabs[(i + step + tabs.length) % tabs.length], true);
		});
	});

	const remembered = document.getElementById(localStorage.getItem("genius-tweaks-tab"));
	if (remembered && tabs.includes(remembered)) select(remembered);
}

// ---------------------------------------------------------------------------
// Toggles
// ---------------------------------------------------------------------------

function setUpToggles(settings) {
	const inputs = [...document.querySelectorAll("input[data-setting]")];

	function updateDependents() {
		document.querySelectorAll("[data-depends-on]").forEach((row) => {
			const parent = document.querySelector(`input[data-setting="${row.dataset.dependsOn}"]`);
			const enabled = parent.checked;
			row.classList.toggle("is-disabled", !enabled);
			row.querySelector("input").disabled = !enabled;
		});
	}

	for (const input of inputs) {
		const key = input.dataset.setting;
		input.checked = settings[key] === true;
		input.addEventListener("change", () => {
			api.storage.sync.set({ [key]: input.checked });
			updateDependents();
		});
	}
	updateDependents();
}

// ---------------------------------------------------------------------------
// Role colours
// ---------------------------------------------------------------------------

function setUpRoleColors(savedColors) {
	const list = document.getElementById("role-list");
	const roleColors = { ...savedColors };
	const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;

	// Debounced: dragging the picker fires many input events, and sync storage limits
	// writes per minute. Flushed when the popup closes so nothing is lost.
	let saveTimer = null;
	function flush() {
		if (saveTimer === null) return;
		clearTimeout(saveTimer);
		saveTimer = null;
		api.storage.sync.set({ roleColors });
	}
	function save() {
		clearTimeout(saveTimer);
		saveTimer = setTimeout(flush, 250);
	}
	window.addEventListener("pagehide", flush);
	document.addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden") flush();
	});

	let collapseOpenRole = null; // only one role editor open at a time

	function makeRole(role) {
		const container = el("div", { class: "role" });

		const header = el("button", { type: "button", class: "row role-header", "aria-expanded": "false" });
		const icon = svg(GT_ROLE_SHAPES[role.shape], "role-icon");
		const label = el("span", { class: "row-text" }, [el("span", { class: "row-label" }, role.label)]);
		const value = el("span", { class: "role-value" });
		const chevron = svg('<path d="M1 3.5 5 7.5 9 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>', "role-chevron");
		header.append(icon, label, value, chevron);

		const editor = el("div", { class: "role-editor", hidden: "" });
		header.setAttribute("aria-controls", (editor.id = `role-editor-${role.key}`));

		const swatches = GT_ROLE_PRESETS.map((preset) => {
			const swatch = el("button", {
				type: "button",
				class: "swatch",
				title: `${preset.label} · ${preset.color}`,
				"aria-label": preset.label,
				"aria-pressed": "false",
			});
			swatch.style.backgroundColor = preset.color;
			swatch.addEventListener("click", () => setColor(preset.color));
			return { swatch, color: preset.color };
		});

		const picker = createColorPicker((color) => setColor(color, true));

		const hex = el("input", {
			type: "text",
			class: "hex-input",
			maxlength: "7",
			spellcheck: "false",
			autocomplete: "off",
			"aria-label": `${role.label} colour hex code`,
		});
		hex.addEventListener("change", () => {
			const match = hex.value.trim().match(HEX_PATTERN);
			if (match) setColor(`#${match[1]}`);
			else render();
		});

		const reset = el("button", { type: "button", class: "reset-button" }, "Reset to default");
		reset.addEventListener("click", () => setColor(role.icon));

		editor.append(
			el("div", { class: "swatches" }, swatches.map((s) => s.swatch)),
			picker.element,
			el("div", { class: "role-editor-footer" }, [hex, reset]),
		);
		container.append(header, editor);

		function expand(open) {
			if (open && collapseOpenRole) collapseOpenRole();
			editor.hidden = !open;
			header.setAttribute("aria-expanded", String(open));
			collapseOpenRole = open ? () => expand(false) : null;
			if (open) picker.setColor(current());
		}
		header.addEventListener("click", () => expand(editor.hidden));

		function current() {
			return roleColors[role.key] || role.icon;
		}

		function render() {
			const color = current();
			const custom = Boolean(roleColors[role.key]);
			icon.style.fill = color;
			value.textContent = custom ? color : "Default";
			value.classList.toggle("is-custom", custom);
			hex.value = color;
			reset.disabled = !custom;
			for (const { swatch, color: c } of swatches) {
				swatch.setAttribute("aria-pressed", String(c === color));
			}
		}

		function setColor(color, fromPicker = false) {
			color = color.toLowerCase();
			if (color === role.icon) delete roleColors[role.key];
			else roleColors[role.key] = color;
			// Keep the picker in sync with swatches/hex/reset (but not with itself, so its
			// hue doesn't jump when saturation or brightness hits zero).
			if (!fromPicker && !editor.hidden) picker.setColor(color);
			render();
			save();
		}

		render();
		return container;
	}

	// Highest role first, as users think of them.
	[...GT_ROLES].reverse().forEach((role) => list.append(makeRole(role)));
}

// ---------------------------------------------------------------------------
// Colour picker: a saturation/brightness area and a hue slider, rendered in the popup.
// (Not <input type="color">: in Firefox its native dialog steals focus from the popup,
// so the chosen colour never arrives.)
// ---------------------------------------------------------------------------

function createColorPicker(onChange) {
	const handle = el("div", { class: "picker-handle" });
	const area = el("div", { class: "picker-area", "aria-label": "Saturation and brightness" }, [handle]);
	const hue = el("input", { type: "range", class: "picker-hue", min: "0", max: "359", "aria-label": "Hue" });
	const element = el("div", { class: "picker" }, [area, hue]);

	let hsv = { h: 0, s: 0, v: 1 };

	function draw() {
		area.style.backgroundColor = `hsl(${hsv.h}, 100%, 50%)`;
		handle.style.left = `${hsv.s * 100}%`;
		handle.style.top = `${(1 - hsv.v) * 100}%`;
		handle.style.backgroundColor = hsvToHex(hsv);
		hue.value = String(Math.round(hsv.h));
	}

	function pickAt(event) {
		const rect = area.getBoundingClientRect();
		hsv.s = clamp((event.clientX - rect.left) / rect.width);
		hsv.v = 1 - clamp((event.clientY - rect.top) / rect.height);
		draw();
		onChange(hsvToHex(hsv));
	}

	area.addEventListener("pointerdown", (event) => {
		area.setPointerCapture(event.pointerId);
		pickAt(event);
	});
	area.addEventListener("pointermove", (event) => {
		if (area.hasPointerCapture(event.pointerId)) pickAt(event);
	});
	hue.addEventListener("input", () => {
		hsv.h = Number(hue.value);
		draw();
		onChange(hsvToHex(hsv));
	});

	return {
		element,
		setColor(hex) {
			hsv = hexToHsv(hex);
			draw();
		},
	};
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function el(tag, attrs = {}, children = []) {
	const node = document.createElement(tag);
	for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
	node.append(...[].concat(children));
	return node;
}

function svg(inner, className) {
	const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	node.setAttribute("viewBox", "0 0 10 10");
	node.setAttribute("class", className);
	node.setAttribute("aria-hidden", "true");
	node.innerHTML = inner;
	return node;
}

const clamp = (n) => Math.min(1, Math.max(0, n));

function hsvToHex({ h, s, v }) {
	const f = (n) => {
		const k = (n + h / 60) % 6;
		return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
	};
	return "#" + [f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, "0")).join("");
}

function hexToHsv(hex) {
	const n = parseInt(hex.slice(1), 16);
	const r = ((n >> 16) & 255) / 255;
	const g = ((n >> 8) & 255) / 255;
	const b = (n & 255) / 255;
	const max = Math.max(r, g, b);
	const d = max - Math.min(r, g, b);
	let h = 0;
	if (d) {
		if (max === r) h = 60 * (((g - b) / d) % 6);
		else if (max === g) h = 60 * ((b - r) / d + 2);
		else h = 60 * ((r - g) / d + 4);
	}
	return { h: (h + 360) % 360, s: max ? d / max : 0, v: max };
}
