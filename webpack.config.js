const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );
const path = require( 'path' );

module.exports = {
	...defaultConfig,
	entry: {
		editor: path.resolve( process.cwd(), 'resources/js/editor.js' ),
		frontend: path.resolve( process.cwd(), 'resources/js/frontend.js' ),
		axe: path.resolve( process.cwd(), 'resources/js/axe.js' ),
	},
	output: {
		filename: '[name].js',
		path: path.resolve( process.cwd(), 'build' ),
	},
	externals: {
		...defaultConfig.externals,
		'axe-core': 'axe',
	},
};
