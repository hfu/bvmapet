// The control card's minimise toggle, shared by both editions.
// The card collapses to a pill (title + chevron); the state is
// kept in localStorage so it survives reloads and edition
// switches (same origin). The markup contract is in the host
// pages: #card > .card-head > .card-title + button.card-toggle,
// with everything else inside .card-body. Styling: card.css.

const STORAGE_KEY = "bvmapet-card-minimized";

export function initCard() {
	const card = document.getElementById("card");
	const toggle = card?.querySelector(".card-toggle");
	if (!card || !toggle) return;

	function setMinimized(minimized, { save = true } = {}) {
		card.classList.toggle("minimized", minimized);
		toggle.setAttribute("aria-expanded", String(!minimized));
		toggle.setAttribute(
			"aria-label",
			minimized ? "Expand controls" : "Minimize controls",
		);
		if (save) {
			try {
				localStorage.setItem(STORAGE_KEY, minimized ? "1" : "0");
			} catch {
				// Storage unavailable (private mode etc.): the
				// state simply lasts for this page.
			}
		}
	}

	let initial = false;
	try {
		initial = localStorage.getItem(STORAGE_KEY) === "1";
	} catch {
		initial = false;
	}
	setMinimized(initial, { save: false });

	toggle.addEventListener("click", () =>
		setMinimized(!card.classList.contains("minimized")),
	);
	// While minimised the whole pill is the target, not just the
	// chevron — a bigger tap area on a phone.
	card.querySelector(".card-title")?.addEventListener("click", () => {
		if (card.classList.contains("minimized")) setMinimized(false);
	});
}
