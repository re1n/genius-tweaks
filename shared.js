// Settings and role definitions shared by content.js and popup.js.

// Defaults for every setting, used when nothing has been saved yet.
const GT_DEFAULT_SETTINGS = {
    feedQAToggle: true,
    globalToggle: true,
    hoverToggle: false,
    profileToggle: false,
    redTateToggle: false,
    recordToggle: false,
    roleColors: {}, // role key -> "#rrggbb"; missing = Genius' default
};

// Role order matters: it's Genius' own CSS precedence on legacy (Bagon) pages, where a user
// with several roles gets the colour of the *last* matching role in this list.
//
// icon: Genius' default role icon colour. name: Genius' default username colour on
// legacy pages (null = not coloured by Genius).
const GT_ROLES = [
    { key: "contributor", label: "Contributor", icon: "#ffffff", name: null, shape: "triangle" },
    { key: "mediator", label: "Mediator", icon: "#ff518c", name: "#fb579e", shape: "square" },
    { key: "transcriber", label: "Transcriber", icon: "#ffa335", name: "#ffa335", shape: "square" },
    { key: "editor", label: "Editor", icon: "#d4aaff", name: "#d4aaff", shape: "star" },
    { key: "moderator", label: "Moderator", icon: "#7689e8", name: "#7689e8", shape: "diamond" },
    { key: "staff", label: "Staff", icon: "#b0c4de", name: "#b0c4de", shape: "circle" },
    { key: "verified_artist", label: "Verified Artist", icon: "#ffff64", name: "#ffff64", shape: "circleCheck" },
];

const GT_ROLE_PRESETS = [
    { label: "Genius yellow (old Editor)", color: "#ffff64" },
    { label: "Editor purple", color: "#d4aaff" },
    { label: "Moderator blue", color: "#7689e8" },
    { label: "Staff grey-blue", color: "#b0c4de" },
    { label: "Transcriber orange", color: "#ffa335" },
    { label: "Mediator pink", color: "#ff518c" },
    { label: "Contributor white", color: "#ffffff" },
];

// Inner SVG markup of Genius' role icons (viewBox 0 0 10 10).
const GT_ROLE_SHAPES = {
    triangle: '<polygon points="5,1 10,9 0,9"></polygon>',
    square: '<rect x="1" y="1" width="8" height="8"></rect>',
    star: '<path d="m5 0 1.43 3.1.1.23.25.04 3.22.46-2.33 2.35-.19.2.05.26L8.1 10 5.21 8.38 5 8.26l-.21.12L1.89 10l.58-3.36.05-.27-.19-.19L0 3.83l3.22-.46.24-.04.11-.24Z"></path>',
    diamond: '<polygon points="5,0 10,5 5,10 0,5"></polygon>',
    circle: '<circle cx="5" cy="5" r="5"></circle>',
    circleCheck: '<circle cx="5" cy="5" r="5"></circle><path stroke-width="0.25" fill="#000" d="M4.43 7 2.25 4.968l.509-.546 1.634 1.524L7.136 3l.546.509L4.43 7Z"></path>',
};
