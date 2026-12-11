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
	// limits writes per minute.
	let saveTimer;
	function save() {
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => api.storage.sync.set({ roleColors }), 250);
	}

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

		const picker = document.createElement("input");
		picker.type = "color";
		picker.className = "form-control form-control-color role-color";
		picker.title = "Custom colour";
		picker.addEventListener("input", () => setColor(picker.value));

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

		controls.append(picker, hex);
		row.append(header, controls);

		function current() {
			return roleColors[role.key] || role.icon;
		}

		function render() {
			const color = current().toLowerCase();
			icon.style.fill = color;
			picker.value = color;
			hex.value = color;
			reset.hidden = !roleColors[role.key];
			swatches.forEach(({ swatch, color: c }) => swatch.classList.toggle("active", c === color));
		}

		function setColor(color) {
			color = color.toLowerCase();
			if (color === role.icon) delete roleColors[role.key];
			else roleColors[role.key] = color;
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
