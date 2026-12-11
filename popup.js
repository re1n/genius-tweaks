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