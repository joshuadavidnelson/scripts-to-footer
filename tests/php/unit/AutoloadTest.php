<?php
/**
 * Tests for the fallback autoloader.
 *
 * @package Scripts_To_Footer
 */

/**
 * Unit tests for src/autoload.php.
 *
 * The file is procedural and registers its loader when included, so the test includes it
 * again and runs the loader it registered. It carries no coverage annotation, since that file has
 * no class or function to name.
 */
class AutoloadTest extends TestCase {

	/**
	 * Registers the loader again and returns it.
	 *
	 * @return Closure
	 */
	private function register_loader() {
		$before = count( spl_autoload_functions() );
		require dirname( __DIR__, 3 ) . '/src/autoload.php';
		$loaders = spl_autoload_functions();

		$this->assertCount( $before + 1, $loaders, 'Including the file registers exactly one loader.' );

		// A new loader is appended to the end of the queue.
		return end( $loaders );
	}

	/**
	 * The loader maps the plugin's namespace to src/ and ignores everything else.
	 *
	 * @return void
	 */
	public function test_loader_maps_the_namespace_and_ignores_other_classes() {
		$loader = $this->register_loader();

		$loader( 'Other\\Thing' );
		$loader( 'ScriptsToFooter\\Missing\\Thing' );
		$loader( 'ScriptsToFooter\\Request\\RequestType' );

		$this->assertFalse( class_exists( 'Other\\Thing', false ) );
		$this->assertFalse( class_exists( 'ScriptsToFooter\\Missing\\Thing', false ) );
		$this->assertTrue( enum_exists( 'ScriptsToFooter\\Request\\RequestType', false ) );
	}
}
