import '../scss/frontend.scss';

/**
 * Frontend execution engine for A11y Shield temporal blocks.
 */
document.addEventListener( 'DOMContentLoaded', () => {
	const data = window.a11yShieldData;
	if ( ! data || ! data.serverTime ) {
		return;
	}

	let serverTime = 0;
	try {
		// Base64 decode and XOR decrypt the server timestamp.
		const decoded = atob( data.serverTime );
		serverTime = parseInt( decoded, 10 ) ^ 0xDEADBEEF;
	} catch ( err ) {
		console.error( 'A11y Shield: Failed to decode server time.', err );
		return;
	}

	const clientTimeOnLoad = Math.floor( Date.now() / 1000 );
	// Calculate skew offset (server time minus local client system clock).
	const timeSkew = serverTime - clientTimeOnLoad;
	const hideClass = data.hideClass || 'a11y-shield-hidden';

	/**
	 * Inspects blocks on the page and applies visibility changes.
	 */
	const checkBlocks = () => {
		const now = Math.floor( Date.now() / 1000 ) + timeSkew;
		const selector = '[data-a11y-shield-start], [data-a11y-shield-end]';
		const elements = document.querySelectorAll( selector );

		elements.forEach( ( el ) => {
			const startAttr = el.getAttribute( 'data-a11y-shield-start' );
			const endAttr = el.getAttribute( 'data-a11y-shield-end' );

			const start = startAttr ? parseInt( startAttr, 10 ) : null;
			const end = endAttr ? parseInt( endAttr, 10 ) : null;

			let shouldHide = false;
			if ( start && now < start ) {
				shouldHide = true;
			}
			if ( end && now > end ) {
				shouldHide = true;
			}

			let targetEl = el;

			// Handle deep wrapper traversal.
			const wrapperSelector = el.getAttribute( 'data-a11y-shield-wrapper' );
			if ( wrapperSelector ) {
				const parent = el.closest( wrapperSelector );
				if ( parent ) {
					targetEl = parent;
				}
			}

			if ( shouldHide ) {
				targetEl.classList.add( hideClass );
			} else {
				targetEl.classList.remove( hideClass );
			}
		} );
	};

	// Perform initial check.
	checkBlocks();

	// Check periodically to handle real-time expiration without reloads.
	setInterval( checkBlocks, 5000 );
} );
