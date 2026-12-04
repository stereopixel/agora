// The saved theme, before first paint (no flash of the wrong one). A file, not inline, so the
// page's CSP needn't allow inline scripts.
try {
	const t = localStorage.getItem('agora.theme');
	if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch {
	// Storage blocked: the system theme it is.
}
