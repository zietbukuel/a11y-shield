/**
 * Jest integration tests for A11y Shield block editor JS filters.
 */

// Mock WordPress hooks before requiring editor.js
const mockHooks = {};
jest.mock('@wordpress/hooks', () => ({
	addFilter: (name, namespace, callback) => {
		mockHooks[name] = mockHooks[name] || [];
		mockHooks[name].push(callback);
	},
	applyFilters: (name, ...args) => {
		let value = args[0];
		if (mockHooks[name]) {
			mockHooks[name].forEach((callback) => {
				value = callback(value, ...args.slice(1));
			});
		}
		return value;
	},
}), { virtual: true });

// Mock WordPress external components/modules
jest.mock('@wordpress/plugins', () => ({
	registerPlugin: jest.fn(),
}), { virtual: true });
jest.mock('@wordpress/editor', () => ({
	PluginDocumentSettingPanel: ({ children }) => children,
}), { virtual: true });
jest.mock('@wordpress/components', () => ({
	PanelBody: ({ children }) => children,
	CheckboxControl: () => null,
	DateTimePicker: () => null,
	ToggleControl: () => null,
}), { virtual: true });
jest.mock('@wordpress/data', () => ({
	useSelect: jest.fn(),
	useDispatch: () => ({
		lockPostSaving: jest.fn(),
		unlockPostSaving: jest.fn(),
		createNotice: jest.fn(),
		removeNotice: jest.fn(),
	}),
}), { virtual: true });
jest.mock('@wordpress/element', () => ({
	useState: (val) => [val, jest.fn()],
	useEffect: jest.fn(),
	Fragment: ({ children }) => children,
}), { virtual: true });
jest.mock('@wordpress/compose', () => ({
	createHigherOrderComponent: (cb) => cb,
}), { virtual: true });
jest.mock('@wordpress/block-editor', () => ({
	InspectorControls: ({ children }) => children,
}), { virtual: true });
jest.mock('@wordpress/api-fetch', () => jest.fn(), { virtual: true });
jest.mock('axe-core', () => ({
	run: jest.fn(),
}));

// Mock styles import
jest.mock('../scss/editor.scss', () => ({}));

// Mock editor environment data
window.a11yShieldEditorData = {
	supportedBlocks: [],
	rules: {
		'color-contrast': 1,
		'image-alt': 1,
		'heading-order': 1,
		'link-name': 1,
		'button-name': 1,
		'table-header': 1,
		'duplicate-id': 1,
	},
};

describe('A11y Shield Gutenberg Filters', () => {
	beforeAll(() => {
		require('../../resources/js/editor.js');
	});

	test('blocks.registerBlockType filter injects custom visibility attributes', () => {
		const settings = { attributes: {} };
		const result = mockHooks['blocks.registerBlockType'][0](settings, 'core/paragraph');

		expect(result.attributes).toHaveProperty('visibilityStartTime');
		expect(result.attributes).toHaveProperty('visibilityEndTime');
	});

	test('blocks.getSaveContent.extraProps appends Unix start/end timestamp attributes', () => {
		const extraProps = {};
		const blockType = { name: 'core/paragraph' };
		const attributes = {
			visibilityStartTime: '2026-07-20T05:00:00.000Z',
			visibilityEndTime: '2026-07-20T06:00:00.000Z',
		};

		const result = mockHooks['blocks.getSaveContent.extraProps'][0](
			extraProps,
			blockType,
			attributes
		);

		const expectedStart = Math.floor(new Date(attributes.visibilityStartTime).getTime() / 1000);
		const expectedEnd = Math.floor(new Date(attributes.visibilityEndTime).getTime() / 1000);

		expect(result).toHaveProperty('data-a11y-shield-start', expectedStart);
		expect(result).toHaveProperty('data-a11y-shield-end', expectedEnd);
	});
});
