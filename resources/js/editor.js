import '../scss/editor.scss';
import axe from 'axe-core';
import { registerPlugin } from '@wordpress/plugins';
import { PluginDocumentSettingPanel } from '@wordpress/editor';
import { PanelBody, CheckboxControl, DateTimePicker, ToggleControl } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { useState, useEffect, Fragment } from '@wordpress/element';
import { addFilter, applyFilters } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls } from '@wordpress/block-editor';

/**
 * Returns the context object or selector for axe-core auditing.
 * Handles both classic Gutenberg editor and iframed Site Editor canvas,
 * avoiding cross-realm element issues.
 *
 * @return {string|Object}
 */
function getEditorAxeContext() {
	// Prioritize the main document if the editor canvas is rendered directly.
	const mainWrapper = document.querySelector( '.editor-styles-wrapper' ) || document.querySelector( '.block-editor-writing-flow' );
	if ( mainWrapper ) {
		return mainWrapper.classList.contains( 'editor-styles-wrapper' ) ? '.editor-styles-wrapper' : '.block-editor-writing-flow';
	}

	// Fallback to checking the iframe if the editor is isolated.
	const iframe = document.querySelector( 'iframe[name="editor-canvas"]' );
	if ( iframe ) {
		const doc = iframe.contentDocument;
		const selector = doc && doc.querySelector( '.editor-styles-wrapper' ) ? '.editor-styles-wrapper' : 'body';
		return {
			include: [ [ 'iframe[name="editor-canvas"]', selector ] ],
		};
	}

	return 'body';
}

// Expose axe globally to allow cross-frame communication.
window.axe = axe;

/**
 * Dynamically injects axe-core (axe.js) into the Gutenberg iframe.
 *
 * @param {HTMLIFrameElement} iframe
 * @return {Promise<boolean>}
 */
const injectAxeIntoIframe = ( iframe ) => {
	return new Promise( ( resolve ) => {
		if ( ! iframe || ! iframe.contentDocument ) {
			resolve( false );
			return;
		}

		// If axe is already loaded in the iframe window.
		if ( iframe.contentWindow.axe ) {
			resolve( true );
			return;
		}

		const scriptId = 'a11y-shield-axe-script';
		if ( iframe.contentDocument.getElementById( scriptId ) ) {
			// Already injected, wait for load or resolve.
			if ( iframe.contentWindow.axe ) {
				resolve( true );
			} else {
				setTimeout( () => resolve( !! iframe.contentWindow.axe ), 500 );
			}
			return;
		}

		const script = iframe.contentDocument.createElement( 'script' );
		script.id = scriptId;
		script.src = window.a11yShieldEditorData?.axeUrl || '';
		script.onload = () => {
			resolve( true );
		};
		script.onerror = ( err ) => {
			console.error( 'A11y Shield: Failed to load axe inside iframe.', err );
			resolve( false );
		};

		iframe.contentDocument.head.appendChild( script );
	} );
};

/**
 * Custom check to audit heading order (no skipped heading levels).
 * Needed because axe-core skips heading order on contenteditable areas in Gutenberg.
 *
 * @param {Element} container
 * @return {Array}
 */
const checkHeadingOrder = ( container ) => {
	if ( ! container ) {
		return [];
	}
	const headings = Array.from( container.querySelectorAll( 'h1, h2, h3, h4, h5, h6' ) );
	const skips = [];

	let prevLevel = 0;
	headings.forEach( ( h ) => {
		const level = parseInt( h.tagName.substring( 1 ), 10 );
		if ( prevLevel > 0 && level > prevLevel + 1 ) {
			skips.push( {
				node: h,
				message: `Heading level skipped: H${ prevLevel } directly to H${ level }`,
			} );
		}
		prevLevel = level;
	} );

	return skips;
};

/**
 * Custom check to detect images with empty alt attributes.
 * Needed because axe-core considers alt="" as a valid pass (decorative image),
 * but editors often leave it empty by mistake instead of intentionally.
 *
 * @param {Element} container
 * @return {Array}
 */
const checkEmptyAltImages = ( container ) => {
	if ( ! container ) {
		return [];
	}
	const images = Array.from( container.querySelectorAll( 'img' ) );
	const emptyAlts = [];

	images.forEach( ( img ) => {
		const alt = img.getAttribute( 'alt' );
		if ( alt === null || alt.trim() === '' ) {
			emptyAlts.push( {
				node: img,
				message: 'Image has no alternative text (alt attribute is empty or missing). Verify if decorative.',
			} );
		}
	} );

	return emptyAlts;
};

/**
 * Document Setting Panel for Accessibility Auditor
 */
const A11yShieldPanel = () => {
	const [ violations, setViolations ] = useState( [] );
	const [ incomplete, setIncomplete ] = useState( [] );
	const [ passes, setPasses ] = useState( [] );
	const [ isAuditing, setIsAuditing ] = useState( false );
	const [ manualChecks, setManualChecks ] = useState( {
		readingOrder: false,
		tabOrder: false,
		altQuality: false,
	} );

	// Listen for post changes
	const postContent = useSelect( ( select ) => {
		const editor = select( 'core/editor' );
		return editor ? editor.getEditedPostContent() : '';
	}, [] );

	const { lockPostSaving, unlockPostSaving } = useDispatch( 'core/editor' );

	useEffect( () => {
		let active = true;
		setIsAuditing( true );

		const runAudit = async () => {
			let context = getEditorAxeContext();
			console.log( '[A11y Shield] getEditorAxeContext returned:', context );

			const iframe = document.querySelector( 'iframe[name="editor-canvas"]' );
			console.log( '[A11y Shield] iframe element found:', !! iframe );

			let auditor = axe;
			const isIframeContext = typeof context === 'object' && context.include;
			console.log( '[A11y Shield] isIframeContext:', isIframeContext );

			if ( isIframeContext && iframe ) {
				console.log( '[A11y Shield] Attempting to inject axe into iframe...' );
				const injected = await injectAxeIntoIframe( iframe );
				console.log( '[A11y Shield] injectAxeIntoIframe returned:', injected );
				console.log( '[A11y Shield] iframe.contentWindow.axe exists:', !! iframe.contentWindow.axe );

				if ( injected && iframe.contentWindow.axe ) {
					auditor = iframe.contentWindow.axe;
					const doc = iframe.contentDocument;
					const prevContext = context;
					context = doc && doc.querySelector( '.editor-styles-wrapper' ) ? '.editor-styles-wrapper' : 'body';
					console.log( '[A11y Shield] Switched context from:', prevContext, 'to:', context );
				} else {
					console.log( '[A11y Shield] Injection failed or window.axe missing. Falling back context to .editor-styles-wrapper' );
					context = '.editor-styles-wrapper';
				}
			}

			// Get rules from settings
			const settingsRules = window.a11yShieldEditorData?.rules || {
				'color-contrast': 1,
				'image-alt': 1,
				'heading-order': 1,
			};

			const enabledRules = [];
			if ( settingsRules['color-contrast'] ) {
				enabledRules.push( 'color-contrast' );
			}
			if ( settingsRules['image-alt'] ) {
				enabledRules.push( 'image-alt' );
			}
			if ( settingsRules['heading-order'] ) {
				enabledRules.push( 'heading-order' );
			}

			console.log( '[A11y Shield] Enabled rules:', enabledRules );

			if ( enabledRules.length === 0 ) {
				console.log( '[A11y Shield] No rules enabled. Exiting.' );
				setIsAuditing( false );
				return;
			}

			try {
				console.log( '[A11y Shield] Executing auditor.run with context:', context );
				const results = await auditor.run( context, {
					runOnly: {
						type: 'rule',
						values: enabledRules,
					},
				} );

				console.log( '[A11y Shield] auditor.run completed successfully.' );
				console.log( '[A11y Shield] Results object:', results );

				// Add custom heading-order violations since axe-core skips contenteditable headings.
				if ( enabledRules.includes( 'heading-order' ) ) {
					const targetDoc = iframe ? iframe.contentDocument : document;
					const containerEl = targetDoc.querySelector( context );
					const headingSkips = checkHeadingOrder( containerEl );

					if ( headingSkips.length > 0 ) {
						// Filter out any empty/inapplicable heading-order results.
						results.violations = results.violations.filter( v => v.id !== 'heading-order' );
						results.violations.push( {
							id: 'heading-order',
							help: 'Heading levels should only increase by one',
							description: 'Ensure the order of headings is semantically correct',
							nodes: headingSkips.map( ( skip ) => ( {
								target: [ skip.node.tagName.toLowerCase() ],
								html: skip.node.outerHTML,
								failureSummary: skip.message,
							} ) ),
						} );
					}
				}

				// Move images with empty alt attributes from passes to incomplete (needs review).
				if ( enabledRules.includes( 'image-alt' ) ) {
					const targetDoc = iframe ? iframe.contentDocument : document;
					const containerEl = targetDoc.querySelector( context );
					const emptyAltImages = checkEmptyAltImages( containerEl );

					if ( emptyAltImages.length > 0 ) {
						// Remove from passes.
						results.passes = results.passes.filter( p => p.id !== 'image-alt' );

						// Filter out any existing image-alt inside incomplete and replace with custom.
						results.incomplete = results.incomplete.filter( i => i.id !== 'image-alt' );
						results.incomplete.push( {
							id: 'image-alt',
							help: 'Image alt text is empty',
							description: 'Ensure images have descriptive alternative text. Leave empty only if purely decorative.',
							nodes: emptyAltImages.map( ( item ) => ( {
								target: [ 'img' ],
								html: item.node.outerHTML,
								failureSummary: item.message,
							} ) ),
						} );
					}
				}

				// Filter incomplete results to remove noisy color-contrast checks where background color could not be determined.
				if ( results.incomplete ) {
					results.incomplete = results.incomplete
						.map( ( item ) => {
							if ( item.id === 'color-contrast' ) {
								const filteredNodes = item.nodes.filter( ( node ) => {
									const summary = node.failureSummary || '';
									return ! summary.includes( 'background color could not be determined' ) &&
									       ! summary.includes( 'background color could not be computed' );
								} );
								return { ...item, nodes: filteredNodes };
							}
							return item;
						} )
						.filter( ( item ) => item.nodes.length > 0 );
				}

				console.log( '[A11y Shield] Violations count:', results.violations.length );
				console.log( '[A11y Shield] Passes count:', results.passes.length );
				console.log( '[A11y Shield] Inapplicable count:', results.inapplicable.length );

				if ( active ) {
					setViolations( results.violations );
					setIncomplete( results.incomplete );
					setPasses( results.passes || [] );
				}
			} catch ( err ) {
				console.error( '[A11y Shield] auditor.run failed with error:', err );
			} finally {
				if ( active ) {
					setIsAuditing( false );
				}
			}
		};

		const timer = setTimeout( runAudit, 1000 );
		return () => {
			active = false;
			clearTimeout( timer );
		};
	}, [ postContent ] );

	const enforcementLevel = window.a11yShieldEditorData?.enforcementLevel || 'warning';

	const hasManualUnchecked = ! manualChecks.readingOrder || ! manualChecks.tabOrder || ! manualChecks.altQuality;

	// Handle saving/publishing lock based on compliance status
	useEffect( () => {
		if ( enforcementLevel === 'lock' && ( violations.length > 0 || hasManualUnchecked ) ) {
			lockPostSaving( 'a11y-shield-lock' );
		} else {
			unlockPostSaving( 'a11y-shield-lock' );
		}
		return () => {
			unlockPostSaving( 'a11y-shield-lock' );
		};
	}, [ violations, manualChecks, enforcementLevel, lockPostSaving, unlockPostSaving ] );

	const hasViolations = violations.length > 0;
	const hasIncomplete = incomplete.length > 0;

	return (
		<PluginDocumentSettingPanel
			name="a11y-shield-status-panel"
			title="A11y Shield Auditor"
			className="a11y-shield-sidebar-panel"
		>
			<div className="a11y-shield-checklist-title" style={ { marginTop: 0 } }>Manual Checks</div>
			<CheckboxControl
				label="Read layout is logical"
				checked={ manualChecks.readingOrder }
				onChange={ ( val ) => setManualChecks( { ...manualChecks, readingOrder: val } ) }
				help="Verify that the screen reader reading sequence is logical."
			/>
			<CheckboxControl
				label="Keyboard tab order is clean"
				checked={ manualChecks.tabOrder }
				onChange={ ( val ) => setManualChecks( { ...manualChecks, tabOrder: val } ) }
				help="Verify that interactive elements can be focused sequentially via Tab."
			/>
			<CheckboxControl
				label="Image alt text is descriptive"
				checked={ manualChecks.altQuality }
				onChange={ ( val ) => setManualChecks( { ...manualChecks, altQuality: val } ) }
				help="Verify that images convey their actual purpose rather than filenames."
			/>

			<div style={ { borderTop: '1px solid rgba(0, 0, 0, 0.08)', margin: '15px 0' } } />

			{ isAuditing ? (
				<div className="a11y-shield-status-box status-warning">
					Auditing content for accessibility...
				</div>
			) : ( ! hasViolations && ! hasIncomplete ) ? (
				<div className="a11y-shield-status-box status-pass">
					<strong>All accessibility checks passed!</strong>
					{ passes.length > 0 && (
						<details style={ { marginTop: '8px' } }>
							<summary style={ { fontWeight: '600', cursor: 'pointer', fontSize: '11px', outline: 'none' } }>
								View Passed Checks ({ passes.length })
							</summary>
							<ul className="a11y-shield-violation-list" style={ { marginTop: '8px', paddingLeft: '12px', borderLeft: '2px solid rgba(6, 95, 70, 0.2)' } }>
								{ passes.map( ( p, idx ) => (
									<li key={ idx } className="a11y-shield-violation-item" style={ { color: '#065f46', fontSize: '11px', marginBottom: '4px' } }>
										✓ <strong>{ p.help }</strong> ({ p.nodes.length } { p.nodes.length === 1 ? 'element' : 'elements' })
									</li>
								) ) }
							</ul>
						</details>
					) }
				</div>
			) : (
				<Fragment>
					{ hasViolations && (
						<div className="a11y-shield-status-box status-fail">
							<strong>Accessibility Violations Found</strong>
							<ul className="a11y-shield-violation-list">
								{ violations.map( ( v, idx ) => (
									<li key={ idx } className="a11y-shield-violation-item">
										<details>
											<summary>
												<strong>{ v.help }</strong> ({ v.nodes.length } { v.nodes.length === 1 ? 'occurrence' : 'occurrences' })
											</summary>
											<div className="a11y-shield-violation-body">
												<p className="a11y-shield-violation-description">{ v.description }</p>
												<ul className="a11y-shield-node-list">
													{ v.nodes.map( ( node, nIdx ) => (
														<li key={ nIdx } className="a11y-shield-node-item">
															{ node.failureSummary && (
																<div className="a11y-shield-node-failure">
																	{ node.failureSummary }
																</div>
															) }
															{ node.html && (
																<pre className="a11y-shield-node-html">
																	<code>{ node.html }</code>
																</pre>
															) }
														</li>
													) ) }
												</ul>
											</div>
										</details>
									</li>
								) ) }
							</ul>
							{ enforcementLevel === 'lock' && (
								<p style={ { fontSize: '11px', margin: '10px 0 0 0', color: '#991b1b' } }>
									Publishing is locked until these violations are resolved.
								</p>
							) }
						</div>
					) }
					{ hasIncomplete && (
						<div className="a11y-shield-status-box status-warning">
							<strong>Potential Issues (Needs Review)</strong>
							<ul className="a11y-shield-violation-list">
								{ incomplete.map( ( v, idx ) => (
									<li key={ idx } className="a11y-shield-violation-item">
										<details>
											<summary>
												<strong>{ v.help }</strong> ({ v.nodes.length } { v.nodes.length === 1 ? 'occurrence' : 'occurrences' })
											</summary>
											<div className="a11y-shield-violation-body">
												<p className="a11y-shield-violation-description">{ v.description }</p>
												<ul className="a11y-shield-node-list">
													{ v.nodes.map( ( node, nIdx ) => (
														<li key={ nIdx } className="a11y-shield-node-item">
															{ node.failureSummary && (
																<div className="a11y-shield-node-failure">
																	{ node.failureSummary }
																</div>
															) }
															{ node.html && (
																<pre className="a11y-shield-node-html">
																	<code>{ node.html }</code>
								</pre>
															) }
														</li>
													) ) }
												</ul>
											</div>
										</details>
									</li>
								) ) }
							</ul>
						</div>
					) }
					{ passes.length > 0 && (
						<div className="a11y-shield-status-box status-pass" style={ { marginTop: '10px' } }>
							<details>
								<summary style={ { color: '#065f46', fontWeight: '600', cursor: 'pointer', fontSize: '11px', outline: 'none' } }>
									<strong>Passed Checks</strong> ({ passes.length })
								</summary>
								<ul className="a11y-shield-violation-list" style={ { marginTop: '8px', paddingLeft: '12px', borderLeft: '2px solid rgba(6, 95, 70, 0.2)' } }>
									{ passes.map( ( p, idx ) => (
										<li key={ idx } className="a11y-shield-violation-item" style={ { color: '#065f46', fontSize: '11px', marginBottom: '4px' } }>
											✓ <strong>{ p.help }</strong> ({ p.nodes.length } { p.nodes.length === 1 ? 'element' : 'elements' })
										</li>
									) ) }
								</ul>
							</details>
						</div>
					) }
				</Fragment>
			) }

			{ enforcementLevel === 'lock' && hasManualUnchecked && (
				<div className="a11y-shield-status-box status-fail" style={ { marginTop: '10px' } }>
					<strong>Manual Checks Required</strong>
					<p style={ { fontSize: '11px', margin: '5px 0 0 0', color: '#991b1b' } }>
						Please verify and check all manual checks to unlock publishing.
					</p>
				</div>
			) }
		</PluginDocumentSettingPanel>
	);
};

registerPlugin( 'a11y-shield-document-panel', {
	render: A11yShieldPanel,
	icon: 'shield-alt',
} );

/**
 * Register block attributes for visibility start/end time.
 */
function addSchedulingAttributes( settings, name ) {
	const supported = window.a11yShieldEditorData?.supportedBlocks || [];
	const isSupported = supported.length === 0 || supported.includes( name );

	if ( isSupported ) {
		settings.attributes = {
			...settings.attributes,
			visibilityStartTime: {
				type: 'string',
				default: '',
			},
			visibilityEndTime: {
				type: 'string',
				default: '',
			},
		};
	}
	return settings;
}
addFilter(
	'blocks.registerBlockType',
	'a11y-shield/add-attributes',
	addSchedulingAttributes
);

/**
 * Higher-Order Component adding settings to Block Advanced Inspector Sidebar.
 */
const withTemporalScheduling = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		const { attributes, setAttributes, name } = props;

		if ( ! attributes ) {
			return <BlockEdit { ...props } />;
		}

		const supported = window.a11yShieldEditorData?.supportedBlocks || [];
		const isSupported = supported.length === 0 || supported.includes( name );

		if ( ! isSupported ) {
			return <BlockEdit { ...props } />;
		}

		const { visibilityStartTime, visibilityEndTime } = attributes;

		return (
			<Fragment>
				<BlockEdit { ...props } />
				<InspectorControls>
					<PanelBody title="A11y Shield: Temporal Scheduling" initialOpen={ false }>
						<ToggleControl
							label="Set Start Date & Time"
							checked={ !! visibilityStartTime }
							onChange={ ( val ) => {
								setAttributes( { visibilityStartTime: val ? new Date().toISOString() : '' } );
							} }
						/>
						{ !! visibilityStartTime && (
							<div style={ { marginBottom: '15px' } }>
								<DateTimePicker
									currentDate={ visibilityStartTime }
									onChange={ ( date ) => setAttributes( { visibilityStartTime: date } ) }
									is12Hour={ false }
								/>
							</div>
						) }
						<ToggleControl
							label="Set End Date & Time"
							checked={ !! visibilityEndTime }
							onChange={ ( val ) => {
								setAttributes( { visibilityEndTime: val ? new Date().toISOString() : '' } );
							} }
						/>
						{ !! visibilityEndTime && (
							<div style={ { marginBottom: '15px' } }>
								<DateTimePicker
									currentDate={ visibilityEndTime }
									onChange={ ( date ) => setAttributes( { visibilityEndTime: date } ) }
									is12Hour={ false }
								/>
							</div>
						) }
					</PanelBody>
				</InspectorControls>
			</Fragment>
		);
	};
}, 'withTemporalScheduling' );

addFilter(
	'editor.BlockEdit',
	'a11y-shield/temporal-scheduling',
	withTemporalScheduling
);

/**
 * Filter blocks.getSaveContent.extraProps to save raw Unix scheduling timestamps in saved markup.
 */
function addSaveProps( extraProps, blockType, attributes ) {
	const supported = window.a11yShieldEditorData?.supportedBlocks || [];
	const isSupported = supported.length === 0 || supported.includes( blockType.name );

	if ( ! isSupported ) {
		return extraProps;
	}

	const { visibilityStartTime, visibilityEndTime } = attributes || {};

	if ( visibilityStartTime || visibilityEndTime ) {
		if ( visibilityStartTime ) {
			const startUnix = Math.floor( new Date( visibilityStartTime ).getTime() / 1000 );
			if ( ! isNaN( startUnix ) ) {
				extraProps['data-a11y-shield-start'] = startUnix;
			}
		}
		if ( visibilityEndTime ) {
			const endUnix = Math.floor( new Date( visibilityEndTime ).getTime() / 1000 );
			if ( ! isNaN( endUnix ) ) {
				extraProps['data-a11y-shield-end'] = endUnix;
			}
		}

		// Apply deep wrapper traversal hook
		extraProps = applyFilters( 'a11y_shield.outermost_wrapper_selector', extraProps, blockType, attributes );
	}

	return extraProps;
}
addFilter(
	'blocks.getSaveContent.extraProps',
	'a11y-shield/add-save-props',
	addSaveProps
);
