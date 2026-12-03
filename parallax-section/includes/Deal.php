<?php
namespace PSB\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; }

if ( ! class_exists( __NAMESPACE__ . '\Deal' ) ) {

	/**
	 * Deal class
	 * Holds the current sale and adds its page under the plugin menu while the sale runs (bpl-tools Admin/DealPage).
	 * The submenu, the page, the dashboard campaign card (BFCMCamping.php) and the plugins-page link all read it.
	 *
	 * @package PSB\Admin
	 */
	class Deal {
		/**
		 * Admin page slug. Contains "parallax-section", which Menu::adminEnqueueScripts() checks for.
		 */
		const SLUG = 'parallax-section-deal';

		/**
		 * Parent menu of the sale page.
		 */
		const PARENT = 'edit.php?post_type=parallax-section';

		/**
		 * Last second of the sale.
		 */
		const END = '2026-12-07 23:59:59 UTC';

		/**
		 * Discount percentage.
		 */
		const DISCOUNT = 45;

		/**
		 * Bigger discount for lifetime plans, for the "up to" version of the sale; 0 turns it off.
		 */
		const UP_TO = 0;

		/**
		 * Coupon passed to the checkout (store-wide in Freemius, valid until 10 Dec 2026).
		 */
		const COUPON = 'BFCM2026';

		/**
		 * Constructor.
		 * Registers the menu after the plugin's other submenus.
		 */
		public function __construct() {
			add_action( 'admin_menu', [ $this, 'adminMenu' ], 20 );
		}

		/**
		 * Unix timestamp of the end of the sale.
		 *
		 * @return int
		 */
		public static function endTime() {
			return (int) strtotime( self::END );
		}

		/**
		 * Whether the sale should be shown: it has not ended and the site is not on Pro.
		 *
		 * @return bool
		 */
		public static function isActive() {
			if ( time() > self::endTime() ) {
				$active = false;
			} else {
				$active = ! ( function_exists( 'ps_fs' ) && ps_fs()->can_use_premium_code() );
			}

			/**
			 * Filter whether the sale (submenu, page, campaign card, plugins-page link) is shown.
			 *
			 * @param bool $active Whether the sale is shown.
			 */
			return (bool) apply_filters( 'psb_deal_is_active', $active );
		}

		/**
		 * Whether the "up to" version of the sale is on.
		 *
		 * @return bool
		 */
		public static function isUpTo() {
			return self::UP_TO > self::DISCOUNT;
		}

		/**
		 * The discount as it reads inside a sentence: "45%" or "up to 60%".
		 *
		 * @return string
		 */
		public static function offText() {
			return self::isUpTo()
				/* translators: %d: Lifetime discount percentage. */
				? sprintf( __( 'up to %d%%', 'parallax-section' ), self::UP_TO )
				/* translators: %d: Discount percentage. */
				: sprintf( __( '%d%%', 'parallax-section' ), self::DISCOUNT );
		}

		/**
		 * Address of the sale page in the admin area.
		 *
		 * @return string
		 */
		public static function url() {
			$base = false === strpos( self::PARENT, '.php' ) ? 'admin.php' : self::PARENT;

			return add_query_arg( 'page', self::SLUG, admin_url( $base ) );
		}

		/**
		 * Adds the sale submenu page.
		 *
		 * @return void
		 */
		public function adminMenu() {
			if ( ! self::isActive() ) {
				return;
			}

			$badge = self::isUpTo()
				/* translators: %d: Lifetime discount percentage. */
				? sprintf( __( 'UP TO %d%%', 'parallax-section' ), self::UP_TO )
				/* translators: %d: Discount percentage. */
				: sprintf( __( '%d%% OFF', 'parallax-section' ), self::DISCOUNT );

			add_submenu_page(
				self::PARENT,
				__( 'Black Friday Deal', 'parallax-section' ),
				esc_html__( 'Black Friday', 'parallax-section' ) . ' <span style="display:inline-block;margin-left:2px;padding:0 5px;border-radius:9px;background:#7047eb;color:#fff;font-size:9px;font-weight:700;line-height:17px;vertical-align:1px;">' . esc_html( $badge ) . '</span>',
				'manage_options',
				self::SLUG,
				[ $this, 'renderPage' ]
			);
		}

		/**
		 * Renders the container for the sale page React app.
		 *
		 * @return void
		 */
		public function renderPage() {
			$info = [
				'version'      => PSB_VERSION,
				'pluginUrl'    => PSB_DIR_URL,
				'adminUrl'     => admin_url(),
				'endTime'      => self::endTime() * 1000,
				'discount'     => self::DISCOUNT,
				'upTo'         => self::isUpTo() ? self::UP_TO : 0,
				'coupon'       => self::COUPON,
				'dashboardUrl' => admin_url( 'edit.php?post_type=parallax-section&page=parallax-section-dashboard#/welcome' ),
			];
			?>
			<div id='psbDeal' data-info='<?php echo esc_attr( wp_json_encode( $info ) ); ?>'></div>
			<?php
		}
	}
	new Deal();
}
