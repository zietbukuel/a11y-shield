# A11y Shield

A11y Shield is a lightweight, Gutenberg-compatible WordPress plugin designed to prevent the publication of inaccessible web content. It integrates real-time accessibility auditing into WordPress Gutenberg blocks using an `axe-core` enforcement gate. In addition, it provides client-side temporal micro-scheduling for individual blocks, allowing you to set start and end visibility windows.

***

## ⚠️ Experimental Disclaimer

> [!WARNING]
> **THIS IS AN EXPERIMENTAL PLUGIN.**
> - It is **NOT suitable for production** environments.
> - It is a **work in progress** and subject to breaking changes.
> - The developers are **not responsible** for any losses, site breakages, data corruption, accessibility fines, compliance issues, or other damages arising from the use of this software. Use entirely at your own risk.

***

## Key Features

1. **Real-Time Accessibility Auditor**: Bundles `axe-core` in the Gutenberg block editor workspace to flag contrast violations, missing alt attributes, and invalid document heading hierarchies.
2. **Post Publishing Interceptor**: Administrators can configure enforcement levels to either show soft warning banners or physically lock the Gutenberg "Publish" action when accessibility violations remain unresolved.
3. **Temporal Micro-Scheduling**: Content creators can define start and end visibility date/time windows for any block. Scheduled blocks are rendered to the DOM and processed on the fly using a highly optimized, client-side vanilla JavaScript engine that adjusts for client clock skew against server timestamps.
4. **Manual Accessibility Audits**: Renders a custom sidebar checklist in Gutenberg to remind content editors of subjective compliance reviews (e.g. keyboard navigation tab order, reading sequence logic, alt text quality).

---

## PHP Hooks (Actions & Filters)

### Filters
* `apply_filters( 'a11y_shield_supported_blocks', array $blocks )`  
  Allows developers to restrict or extend which specific block slugs are targeted by the accessibility and temporal scheduling systems. Returns an empty array `[]` by default (meaning all blocks are supported).
* `apply_filters( 'a11y_shield_temporal_css_class', 'a11y-shield-hidden' )`  
  Overrides the default CSS class used to hide expired scheduled blocks on the frontend (styled as `display: none !important`).
* `apply_filters( 'a11y_shield_third_party_block_wrappers', array $selectors )`  
  Allows mapping specific block names to outermost parent wrapper CSS selectors. Ensures that temporal scheduling hiding is applied to nested/third-party blocks safely.

### Actions
* `do_action( 'a11y_shield_before_rendering_scheduled_block', $block_content, $block )`  
  Fires on the frontend right before a scheduled block is evaluated and processed, enabling tracking, logging, or custom rendering integrations.

---

## JavaScript Filter Intercepts

* `a11y_shield.outermost_wrapper_selector`  
  Applied via Gutenberg's `blocks.getSaveContent.extraProps` filter. Developers can tap into this filter to register specific structural overrides for custom properties.
  ```javascript
  wp.hooks.addFilter(
      'a11y_shield.outermost_wrapper_selector',
      'my-theme/override-wrapper',
      ( extraProps, blockType, attributes ) => {
          if ( blockType.name === 'my/nested-block' ) {
              extraProps['data-a11y-shield-wrapper'] = '.my-outermost-container';
          }
          return extraProps;
      }
  );
  ```

---

## Development & Compilation

To build and compile CSS/JS assets, run the following commands:

1. **Install PHP Dependencies**:
   ```bash
   composer install
   ```

2. **Install Node Dependencies**:
   ```bash
   npm install
   ```

3. **Build Assets**:
   ```bash
   npm run build
   ```

4. **Watch Assets (Development)**:
   ```bash
   npm run start
   ```

---

## Running Automated Tests & Quality Checks

Run the testing and linting suites directly inside your terminal:

* **PHPUnit Suite (Unit & Integration)**:
  ```bash
  vendor/bin/phpunit
  ```

* **Jest JS Suite (Filters & Editor React)**:
  ```bash
  npm run test:js
  ```

* **PHP CodeSniffer (WordPress Style Linting)**:
  ```bash
  composer lint:phpcs
  ```

* **PHP Code Beautifier (Auto-Fix Code Style)**:
  ```bash
  composer lint:phpcbf
  ```

* **PHPStan (Static Analysis)**:
  ```bash
  composer lint:phpstan
  ```

---

## Manual Accessibility Audits

Automatic scanners (like `axe-core`) can only detect roughly 30% to 40% of standard accessibility issues. Many vital accessibility criteria (such as reading flow, keyboard navigation, and descriptive text quality) are subjective and require manual human confirmation.

A11y Shield provides a **Manual Checks** sidebar panel where content editors must self-certify three criteria:
1. **Read layout is logical**: Confirming the page's screen reader reading hierarchy matches the visual flow of content.
2. **Keyboard tab order is clean**: Confirming interactive elements can be focused sequentially via the `Tab` key without getting stuck (no keyboard traps).
3. **Image alt text is descriptive**: Confirming image alternative texts are descriptive and meaningful (e.g., `"A11y Shield Logo"`) rather than automated filenames (e.g., `"screenshot_2026_07.png"`).

### Lock Enforcement Integration
If the plugin is configured with the **Enforce (Lock Publishing)** level:
* Publishing and saving the post will remain physically locked in the block editor until **all three manual checklist items** are checked.
* This ensures that editors actively complete manual reviews before publishing content.
