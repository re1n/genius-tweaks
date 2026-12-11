const api = globalThis.browser ?? globalThis.chrome;

document.addEventListener('DOMContentLoaded', () => {
	const feedQAToggle = document.getElementById("feed-qa-toggle-switch");
    const globalToggle = document.getElementById("global-toggle-switch");
	const hoverToggle = document.getElementById("hover-toggle-switch");
	const profileToggle = document.getElementById("profile-toggle-switch");
	const redTateToggle = document.getElementById("red-tate-toggle-switch");
	const recordToggle = document.getElementById("records-toggle-switch");

	const toggles = [
		"feedQAToggle",
		"globalToggle",
		"hoverToggle",
		"profileToggle",
		"redTateToggle",
		"recordToggle"
	]

	const defaultSettings = {
		"feedQAToggle": true,
		"globalToggle": true,
		"hoverToggle": false,
		"profileToggle": false,
		"redTateToggle": false,
		"recordToggle": false
	}

	api.storage.sync.get(toggles).then((r) => {
		if (typeof r.globalToggle === "undefined") {
			api.storage.sync.set(defaultSettings);
			feedQAToggle.checked = defaultSettings.feedQAToggle;
			globalToggle.checked = defaultSettings.globalToggle;
			hoverToggle.checked = defaultSettings.hoverToggle;
			profileToggle.checked = defaultSettings.profileToggle;
			redTateToggle.checked = defaultSettings.redTateToggle;
			recordToggle.checked = defaultSettings.recordToggle;
		}
        else {
			feedQAToggle.checked = r.feedQAToggle;
			globalToggle.checked = r.globalToggle;
        	hoverToggle.checked = r.hoverToggle;
        	profileToggle.checked = r.profileToggle;
			redTateToggle.checked = r.redTateToggle;
			recordToggle.checked = r.recordToggle;
		}
		updateToggles();
    });

	feedQAToggle.addEventListener("change", () => {
		api.storage.sync.set({ feedQAToggle: feedQAToggle.checked });
	});
	globalToggle.addEventListener("change", () => {
		api.storage.sync.set({ globalToggle: globalToggle.checked });
	});
	hoverToggle.addEventListener("change", () => {
		api.storage.sync.set({ hoverToggle: hoverToggle.checked });
	});
	profileToggle.addEventListener("change", () => {
		api.storage.sync.set({ profileToggle: profileToggle.checked });
	});
	redTateToggle.addEventListener("change", () => {
		api.storage.sync.set({ redTateToggle: redTateToggle.checked });
	});
	recordToggle.addEventListener("change", () => {
		api.storage.sync.set({ recordToggle: recordToggle.checked });
	});


	function updateToggles() {
        const isEnabled = globalToggle.checked;
        hoverToggle.disabled = !isEnabled;
        profileToggle.disabled = !isEnabled;
    }

    globalToggle.addEventListener("change", updateToggles);
});
// ---------------------------------------------------------------------------
// Role colours (GT_ROLES / GT_ROLE_PRESETS / GT_ROLE_SHAPES come from roles.js)
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', async () => {
	const container = document.getElementById("role-colors");
	const SVG_NS = "http://www.w3.org/2000/svg";
	const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;

	let { roleColors } = await api.storage.sync.get({ roleColors: {} });
	roleColors = { ...roleColors };

	// Debounced: dragging the colour picker fires many input events, and sync storage
	// limits writes per minute. Flushed when the popup closes so nothing is lost.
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

	// Only one custom picker open at a time.
	let closeOpenPicker = null;

	function makeRow(role) {
		const row = document.createElement("div");
		row.className = "role-row";

		const header = document.createElement("div");
		header.className = "role-row-header";

		const icon = document.createElementNS(SVG_NS, "svg");
		icon.setAttribute("viewBox", "0 0 10 10");
		icon.setAttribute("class", "role-icon");
		icon.innerHTML = GT_ROLE_SHAPES[role.shape];

		const label = document.createElement("span");
		label.textContent = role.label;

		const reset = document.createElement("button");
		reset.type = "button";
		reset.className = "btn btn-link btn-sm role-reset";
		reset.textContent = "Reset to default";

		header.append(icon, label, reset);

		const controls = document.createElement("div");
		controls.className = "role-controls";

		const swatches = GT_ROLE_PRESETS.map((preset) => {
			const swatch = document.createElement("button");
			swatch.type = "button";
			swatch.className = "role-swatch";
			swatch.style.backgroundColor = preset.color;
			swatch.title = `${preset.label} (${preset.color})`;
			swatch.setAttribute("aria-label", swatch.title);
			swatch.addEventListener("click", () => setColor(preset.color));
			controls.append(swatch);
			return { swatch, color: preset.color };
		});

		// Custom colour: an in-popup picker rather than <input type="color">, whose native
		// dialog steals focus from the extension popup in Firefox, so the chosen colour
		// never arrives.
		const pickerButton = document.createElement("button");
		pickerButton.type = "button";
		pickerButton.className = "role-custom";
		pickerButton.title = "Custom colour";
		pickerButton.setAttribute("aria-label", `${role.label} custom colour`);
		pickerButton.setAttribute("aria-expanded", "false");

		const picker = createColorPicker((color) => setColor(color, true));
		picker.element.hidden = true;

		function togglePicker(open = picker.element.hidden) {
			if (open && closeOpenPicker) closeOpenPicker();
			picker.element.hidden = !open;
			pickerButton.setAttribute("aria-expanded", String(open));
			closeOpenPicker = open ? () => togglePicker(false) : null;
			if (open) picker.setColor(current());
		}
		pickerButton.addEventListener("click", () => togglePicker());

		const hex = document.createElement("input");
		hex.type = "text";
		hex.className = "form-control form-control-sm role-hex";
		hex.maxLength = 7;
		hex.spellcheck = false;
		hex.setAttribute("aria-label", `${role.label} colour hex code`);
		hex.addEventListener("change", () => {
			const match = hex.value.trim().match(HEX_PATTERN);
			if (match) setColor(`#${match[1]}`);
			else render();
		});

		controls.append(pickerButton, hex);
		row.append(header, controls, picker.element);

		function current() {
			return roleColors[role.key] || role.icon;
		}

		function render() {
			const color = current().toLowerCase();
			icon.style.fill = color;
			pickerButton.style.setProperty("--current", color);
			hex.value = color;
			reset.hidden = !roleColors[role.key];
			swatches.forEach(({ swatch, color: c }) => swatch.classList.toggle("active", c === color));
		}

		function setColor(color, fromPicker = false) {
			color = color.toLowerCase();
			if (color === role.icon) delete roleColors[role.key];
			else roleColors[role.key] = color;
			// Keep the open picker in sync with swatches/hex/reset (but not with itself,
			// so its hue doesn't jump when saturation or brightness hits zero).
			if (!fromPicker && !picker.element.hidden) picker.setColor(color);
			render();
			save();
		}

		reset.addEventListener("click", () => setColor(role.icon));
		render();
		return row;
	}

	// Highest role first, as users think of them.
	[...GT_ROLES].reverse().forEach((role) => container.append(makeRow(role)));
});

// ---------------------------------------------------------------------------
// Minimal HSV colour picker: a saturation/brightness square and a hue slider.
// ---------------------------------------------------------------------------

function hsvToHex(h, s, v) {
	const f = (n) => {
		const k = (n + h / 60) % 6;
		return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
	};
	return "#" + [f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, "0")).join("");
}

function hexToHsv(hex) {
	const n = parseInt(hex.slice(1), 16);
	const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
	const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
	let h = 0;
	if (d) {
		if (max === r) h = 60 * (((g - b) / d) % 6);
		else if (max === g) h = 60 * ((b - r) / d + 2);
		else h = 60 * ((r - g) / d + 4);
	}
	return { h: (h + 360) % 360, s: max ? d / max : 0, v: max };
}

function createColorPicker(onChange) {
	const element = document.createElement("div");
	element.className = "role-picker";

	const area = document.createElement("div");
	area.className = "role-picker-area";
	const handle = document.createElement("div");
	handle.className = "role-picker-handle";
	area.append(handle);

	const hue = document.createElement("input");
	hue.type = "range";
	hue.className = "role-picker-hue";
	hue.min = "0";
	hue.max = "359";
	hue.setAttribute("aria-label", "Hue");

	element.append(area, hue);

	let hsv = { h: 0, s: 0, v: 1 };

	function draw() {
		area.style.backgroundColor = `hsl(${hsv.h}, 100%, 50%)`;
		handle.style.left = `${hsv.s * 100}%`;
		handle.style.top = `${(1 - hsv.v) * 100}%`;
		handle.style.backgroundColor = hsvToHex(hsv.h, hsv.s, hsv.v);
		hue.value = String(Math.round(hsv.h));
	}

	function emit() {
		draw();
		onChange(hsvToHex(hsv.h, hsv.s, hsv.v));
	}

	function pickAt(event) {
		const rect = area.getBoundingClientRect();
		hsv.s = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
		hsv.v = 1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
		emit();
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
		emit();
	});

	return {
		element,
		setColor(hex) {
			hsv = hexToHsv(hex);
			draw();
		},
	};
}
