import '../scss/editor.scss';
import axe from 'axe-core';
import apiFetch from '@wordpress/api-fetch';
import { registerPlugin } from '@wordpress/plugins';
import { PluginDocumentSettingPanel } from '@wordpress/editor';
import { PanelBody, DateTimePicker, ToggleControl } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { useState, useEffect, Fragment } from '@wordpress/element';
import { addFilter, applyFilters } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls } from '@wordpress/block-editor';

// Expose axe globally if needed.
window.axe = axe;

/**
 * Document Setting Panel for Accessibility Auditor
 */
const A11yShieldPanel = () => {
	const [violations, setViolations] = useState([]);
	const [incomplete, setIncomplete] = useState([]);
	const [passes, setPasses] = useState([]);
	const [isAuditing, setIsAuditing] = useState(false);


	const postContent = useSelect((select) => {
		const editor = select('core/editor');
		return editor ? editor.getEditedPostContent() : '';
	}, []);

	const { createNotice, removeNotice } = useDispatch('core/notices');


	useEffect(() => {
		let active = true;
		setIsAuditing(true);

		const runAudit = async () => {
			// Get rules from settings
			const settingsRules = window.a11yShieldEditorData?.rules || {
				'color-contrast': 1,
				'image-alt': 1,
				'heading-order': 1,
				'link-name': 1,
				'button-name': 1,
				'table-header': 1,
				'duplicate-id': 1,
			};

			const enabledRules = Object.keys(settingsRules).filter(
				(key) => settingsRules[key] === 1 || settingsRules[key] === true || settingsRules[key] === '1'
			);

			console.log('[A11y Shield] Enabled rules:', enabledRules);

			if (enabledRules.length === 0) {
				console.log('[A11y Shield] No rules enabled. Exiting.');
				setIsAuditing(false);
				return;
			}

			try {
				console.log('[A11y Shield] Fetching server-rendered HTML for raw block content...');
				const response = await apiFetch({
					path: '/a11y-shield/v1/render',
					method: 'POST',
					data: { content: postContent },
				});

				const renderedHtml = response?.html || '';
				console.log('[A11y Shield] Server-rendered HTML received. Length:', renderedHtml.length);

				// Create an off-screen container element to parse and run axe-core on.
				const tempDiv = document.createElement('div');
				tempDiv.style.position = 'absolute';
				tempDiv.style.width = '0';
				tempDiv.style.height = '0';
				tempDiv.style.overflow = 'hidden';
				tempDiv.style.top = '-9999px';
				tempDiv.style.left = '-9999px';
				tempDiv.innerHTML = renderedHtml;
				document.body.appendChild(tempDiv);

				// Reclassify images with empty alt attributes.
				const imgs = tempDiv.querySelectorAll('img');
				const emptyAltImages = [];
				imgs.forEach((img) => {
					const alt = img.getAttribute('alt');
					if (alt === null || alt.trim() === '') {
						emptyAltImages.push({
							html: img.outerHTML,
							message: 'Image has no alternative text (alt attribute is empty or missing). Verify if decorative.',
						});
					}
				});

				// Map custom settings rules to actual axe-core rule IDs
				const axeRules = [];
				enabledRules.forEach((r) => {
					if (r === 'table-header') {
						axeRules.push('td-has-header', 'th-has-data-cells');
					} else {
						axeRules.push(r);
					}
				});

				console.log('[A11y Shield] Executing axe.run on rendered container with rules:', axeRules);
				let results;
				try {
					results = await axe.run(tempDiv, {
						runOnly: {
							type: 'rule',
							values: axeRules,
						},
					});
				} finally {
					document.body.removeChild(tempDiv);
				}

				console.log('[A11y Shield] axe.run completed successfully. Results:', results);

				// Move images with empty alt attributes from passes to incomplete (needs review).
				if (enabledRules.includes('image-alt') && emptyAltImages.length > 0) {
					// Remove from passes.
					results.passes = results.passes.filter(p => p.id !== 'image-alt');

					// Filter out any existing image-alt inside incomplete and replace with custom.
					results.incomplete = results.incomplete.filter(i => i.id !== 'image-alt');
					results.incomplete.push({
						id: 'image-alt',
						help: 'Image alt text is empty',
						description: 'Ensure images have descriptive alternative text. Leave empty only if purely decorative.',
						nodes: emptyAltImages.map((item) => ({
							target: ['img'],
							html: item.html,
							failureSummary: item.message,
						})),
					});
				}

				// Filter incomplete results to remove noisy color-contrast checks where background color could not be determined.
				if (results.incomplete) {
					results.incomplete = results.incomplete
						.map((item) => {
							if (item.id === 'color-contrast') {
								const filteredNodes = item.nodes.filter((node) => {
									const summary = node.failureSummary || '';
									return !summary.includes('background color could not be determined') &&
										!summary.includes('background color could not be computed');
								});
								return { ...item, nodes: filteredNodes };
							}
							return item;
						})
						.filter((item) => item.nodes.length > 0);
				}

				console.log('[A11y Shield] Violations count:', results.violations.length);
				console.log('[A11y Shield] Passes count:', results.passes.length);
				console.log('[A11y Shield] Inapplicable count:', results.inapplicable.length);

				if (active) {
					setViolations(results.violations);
					setIncomplete(results.incomplete);
					setPasses(results.passes || []);
				}
			} catch (err) {
				console.error('[A11y Shield] runAudit failed with error:', err);
			} finally {
				if (active) {
					setIsAuditing(false);
				}
			}
		};

		const timer = setTimeout(runAudit, 1000);
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [postContent]);

	// Manage Gutenberg editor top notice banners
	useEffect(() => {
		const noticeId = 'a11y-shield-violations-notice';
		if (!isAuditing && violations.length > 0) {
			const msg = `A11y Shield: This page contains ${violations.length} unresolved accessibility ${violations.length === 1 ? 'violation' : 'violations'}! Please check the A11y Shield sidebar panel for details.`;
			createNotice('error', msg, {
				id: noticeId,
				isDismissible: true,
			});
		} else {
			removeNotice(noticeId);
		}
		return () => {
			removeNotice(noticeId);
		};
	}, [violations, isAuditing, createNotice, removeNotice]);


	const hasViolations = violations.length > 0;
	const hasIncomplete = incomplete.length > 0;

	return (
		<PluginDocumentSettingPanel
			name="a11y-shield-status-panel"
			title="A11y Shield Auditor"
			className="a11y-shield-sidebar-panel"
		>

			{isAuditing ? (
				<div className="a11y-shield-status-box status-warning">
					Auditing content for accessibility...
				</div>
			) : (!hasViolations && !hasIncomplete) ? (
				<div className="a11y-shield-status-box status-pass">
					<strong>All accessibility checks passed!</strong>
					{passes.length > 0 && (
						<details style={{ marginTop: '8px' }}>
							<summary style={{ fontWeight: '600', cursor: 'pointer', fontSize: '11px', outline: 'none' }}>
								View Passed Checks ({passes.length})
							</summary>
							<ul className="a11y-shield-violation-list" style={{ marginTop: '8px', paddingLeft: '12px', borderLeft: '2px solid rgba(6, 95, 70, 0.2)' }}>
								{passes.map((p, idx) => (
									<li key={idx} className="a11y-shield-violation-item" style={{ color: '#065f46', fontSize: '11px', marginBottom: '4px' }}>
										✓ <strong>{p.help}</strong> ({p.nodes.length} {p.nodes.length === 1 ? 'element' : 'elements'})
									</li>
								))}
							</ul>
						</details>
					)}
				</div>
			) : (
				<Fragment>
					{hasViolations && (
						<div className="a11y-shield-status-box status-fail">
							<strong>Accessibility Violations Found</strong>
							<ul className="a11y-shield-violation-list">
								{violations.map((v, idx) => (
									<li key={idx} className="a11y-shield-violation-item">
										<details>
											<summary>
												<strong>{v.help}</strong> ({v.nodes.length} {v.nodes.length === 1 ? 'occurrence' : 'occurrences'})
											</summary>
											<div className="a11y-shield-violation-body">
												<p className="a11y-shield-violation-description">{v.description}</p>
												<ul className="a11y-shield-node-list">
													{v.nodes.map((node, nIdx) => (
														<li key={nIdx} className="a11y-shield-node-item">
															{node.failureSummary && (
																<div className="a11y-shield-node-failure">
																	{node.failureSummary}
																</div>
															)}
															{node.html && (
																<pre className="a11y-shield-node-html">
																	<code>{node.html}</code>
																</pre>
															)}
														</li>
													))}
												</ul>
											</div>
										</details>
									</li>
								))}
							</ul>

						</div>
					)}
					{hasIncomplete && (
						<div className="a11y-shield-status-box status-warning">
							<strong>Potential Issues (Needs Review)</strong>
							<ul className="a11y-shield-violation-list">
								{incomplete.map((v, idx) => (
									<li key={idx} className="a11y-shield-violation-item">
										<details>
											<summary>
												<strong>{v.help}</strong> ({v.nodes.length} {v.nodes.length === 1 ? 'occurrence' : 'occurrences'})
											</summary>
											<div className="a11y-shield-violation-body">
												<p className="a11y-shield-violation-description">{v.description}</p>
												<ul className="a11y-shield-node-list">
													{v.nodes.map((node, nIdx) => (
														<li key={nIdx} className="a11y-shield-node-item">
															{node.failureSummary && (
																<div className="a11y-shield-node-failure">
																	{node.failureSummary}
																</div>
															)}
															{node.html && (
																<pre className="a11y-shield-node-html">
																	<code>{node.html}</code>
																</pre>
															)}
														</li>
													))}
												</ul>
											</div>
										</details>
									</li>
								))}
							</ul>
						</div>
					)}
					{passes.length > 0 && (
						<div className="a11y-shield-status-box status-pass" style={{ marginTop: '10px' }}>
							<details>
								<summary style={{ color: '#065f46', fontWeight: '600', cursor: 'pointer', fontSize: '11px', outline: 'none' }}>
									<strong>Passed Checks</strong> ({passes.length})
								</summary>
								<ul className="a11y-shield-violation-list" style={{ marginTop: '8px', paddingLeft: '12px', borderLeft: '2px solid rgba(6, 95, 70, 0.2)' }}>
									{passes.map((p, idx) => (
										<li key={idx} className="a11y-shield-violation-item" style={{ color: '#065f46', fontSize: '11px', marginBottom: '4px' }}>
											✓ <strong>{p.help}</strong> ({p.nodes.length} {p.nodes.length === 1 ? 'element' : 'elements'})
										</li>
									))}
								</ul>
							</details>
						</div>
					)}
				</Fragment>
			)}


		</PluginDocumentSettingPanel>
	);
};

registerPlugin('a11y-shield-document-panel', {
	render: A11yShieldPanel,
	icon: 'shield-alt',
});

/**
 * Register block attributes for visibility start/end time.
 */
function addSchedulingAttributes(settings, name) {
	const supported = window.a11yShieldEditorData?.supportedBlocks || [];
	const isSupported = supported.length === 0 || supported.includes(name);

	if (isSupported) {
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
const withTemporalScheduling = createHigherOrderComponent((BlockEdit) => {
	return (props) => {
		const { attributes, setAttributes, name } = props;

		if (!attributes) {
			return <BlockEdit {...props} />;
		}

		const supported = window.a11yShieldEditorData?.supportedBlocks || [];
		const isSupported = supported.length === 0 || supported.includes(name);

		if (!isSupported) {
			return <BlockEdit {...props} />;
		}

		const { visibilityStartTime, visibilityEndTime } = attributes;

		return (
			<Fragment>
				<BlockEdit {...props} />
				<InspectorControls>
					<PanelBody title="A11y Shield: Temporal Scheduling" initialOpen={false}>
						<ToggleControl
							label="Set Start Date & Time"
							checked={!!visibilityStartTime}
							onChange={(val) => {
								setAttributes({ visibilityStartTime: val ? new Date().toISOString() : '' });
							}}
						/>
						{!!visibilityStartTime && (
							<div style={{ marginBottom: '15px' }}>
								<DateTimePicker
									currentDate={visibilityStartTime}
									onChange={(date) => setAttributes({ visibilityStartTime: date })}
									is12Hour={false}
								/>
							</div>
						)}
						<ToggleControl
							label="Set End Date & Time"
							checked={!!visibilityEndTime}
							onChange={(val) => {
								setAttributes({ visibilityEndTime: val ? new Date().toISOString() : '' });
							}}
						/>
						{!!visibilityEndTime && (
							<div style={{ marginBottom: '15px' }}>
								<DateTimePicker
									currentDate={visibilityEndTime}
									onChange={(date) => setAttributes({ visibilityEndTime: date })}
									is12Hour={false}
								/>
							</div>
						)}
					</PanelBody>
				</InspectorControls>
			</Fragment>
		);
	};
}, 'withTemporalScheduling');

addFilter(
	'editor.BlockEdit',
	'a11y-shield/temporal-scheduling',
	withTemporalScheduling
);

/**
 * Filter blocks.getSaveContent.extraProps to save raw Unix scheduling timestamps in saved markup.
 */
function addSaveProps(extraProps, blockType, attributes) {
	const supported = window.a11yShieldEditorData?.supportedBlocks || [];
	const isSupported = supported.length === 0 || supported.includes(blockType.name);

	if (!isSupported) {
		return extraProps;
	}

	const { visibilityStartTime, visibilityEndTime } = attributes || {};

	if (visibilityStartTime || visibilityEndTime) {
		if (visibilityStartTime) {
			const startUnix = Math.floor(new Date(visibilityStartTime).getTime() / 1000);
			if (!isNaN(startUnix)) {
				extraProps['data-a11y-shield-start'] = startUnix;
			}
		}
		if (visibilityEndTime) {
			const endUnix = Math.floor(new Date(visibilityEndTime).getTime() / 1000);
			if (!isNaN(endUnix)) {
				extraProps['data-a11y-shield-end'] = endUnix;
			}
		}

		// Apply deep wrapper traversal hook
		extraProps = applyFilters('a11y_shield.outermost_wrapper_selector', extraProps, blockType, attributes);
	}

	return extraProps;
}
addFilter(
	'blocks.getSaveContent.extraProps',
	'a11y-shield/add-save-props',
	addSaveProps
);
