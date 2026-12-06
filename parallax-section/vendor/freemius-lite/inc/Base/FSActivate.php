<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }

class FSActivate extends FS_Lite
{

    protected $url = 'https://api.bplugins.com/wp-json/data/v1/accept-data';
    protected $freemius_install_form_action = 'https://wp.freemius.com/action/service/user/install/';
    protected $status = false;
    protected $nonce = null;
    protected $last_check = null;
    protected $marketing_allowed = false;
    protected static $_instance = null;
    protected $email = null;
    protected $opt_in_assets_loaded = false;

    function __construct($config, $__FILE__)
    {
        parent::__construct($config, $__FILE__);
        $this->config->version = $this->version;
        // wordpress.org: the opt-in screen loads no images from another server.
        // The plugin passes its own icon in the config ('icon' => URL inside the
        // plugin); without one the screen shows no plugin icon. The Freemius logo
        // ships with the SDK (assets/connect.svg).
        $this->config->icon = isset($this->config->icon) ? esc_url_raw($this->config->icon) : '';
        $this->config->connect_logo = plugin_dir_url(plugin_dir_path(__DIR__)) . 'assets/connect.svg';
        $this->register();
    }

    private function register()
    {
        $this->status = get_option("$this->prefix-opt_in", false);
        $this->last_check = get_option("$this->prefix-info-check", time() - 1);
        $this->marketing_allowed = get_option("$this->prefix-marketing-allowed", false);

        add_filter("plugin_action_links_$this->base_name", [$this, 'opt_in_button']);
        add_action('admin_init', [$this, 'maybe_redirect_to_opt_in']);
        add_action('admin_enqueue_scripts', [$this, 'enqueue_assets']);

        if (!$this->status) {
            add_action('admin_menu', [$this, 'add_opt_in_menu'], 10, 2);
        }

        register_activation_hook($this->__FILE__, [&$this, '_activate_plugin_hook']);

        add_action('admin_footer', [$this, 'opt_in_modal']);
        add_action('admin_footer', [$this, 'initialize_opt_in']);

        add_action('wp_ajax_bsdk_fetch_info_' . $this->config->id, [$this, 'fetch_info']);
        add_action('wp_ajax_fs_init', [$this, 'fs_init']);
        add_action('wp_ajax_fs_notice_dismiss_' . $this->config->slug, [$this, 'fs_notice_dismiss']);
        add_action('admin_notices', [$this, 'fs_admin_notice']);

        register_deactivation_hook($this->__FILE__, [&$this, '_deactivate_plugin_hook']);
    }


    /**
     * The pending-activation notice for this plugin ("check your email"), or an
     * empty array. Only admins see it: the dismiss and opt-in AJAX need
     * manage_options anyway.
     */
    function pending_notice()
    {
        if (!current_user_can('manage_options')) {
            return [];
        }
        $fs_accounts = $this->get_fs_accounts();
        return $fs_accounts['admin_notices'][$this->config->slug]['activation_pending'] ?? [];
    }

    function fs_admin_notice()
    {
        // Nothing to show: no empty placeholder (and no script, see enqueue_assets()).
        $notice = $this->pending_notice();
        if (!$notice) {
            return;
        }
        echo "<div class='fs_notice_board' data-nonce='" . esc_attr(wp_create_nonce('fs_lite_nonce')) . "' data-slug='" . esc_attr($this->config->slug) . "' data data-notice='" . esc_attr(wp_json_encode($notice)) . "'></div>";
    }

    function fs_notice_dismiss()
    {
        if (!wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['nonce'] ?? '')), "fs_lite_nonce") || current_user_can('manage_options') === false) {
            wp_send_json_error();
        }
        $fs_accounts = $this->get_fs_accounts();
        unset($fs_accounts['admin_notices'][$this->config->slug]['activation_pending']);
        update_option('fs_lite_accounts', $fs_accounts);
        wp_send_json_success('notice dismissed ' . $this->config->slug);
    }

    function fs_init()
    {
        if (!wp_verify_nonce(sanitize_text_field(wp_unslash(isset($_POST['nonce']) ? $_POST['nonce'] : '')), "fs_lite_nonce") || current_user_can('manage_options') === false) {
            wp_send_json_error();
        }
        try {
            $info = map_deep(wp_unslash(isset($_POST['info']) ? $_POST['info'] : []), 'sanitize_text_field');
            $notice = map_deep(wp_unslash(isset($_POST['notice']) ? $_POST['notice'] : []), 'sanitize_text_field');
            $fs_accounts = $this->get_fs_accounts();

            if (isset($info['is_skip_activation']) && $info['is_skip_activation'] === 'true') {
                $site = $this->get_data();
                $secret_key = (bool) $site->secret_key;
                $public_key = (bool) $site->public_key;
                if ($secret_key && $public_key) {
                    if (isset($fs_accounts['plugin_data'][$this->config->slug]['is_anonymous'])) {
                        unset($fs_accounts['plugin_data'][$this->config->slug]['is_anonymous']);
                    }
                } else {
                    $fs_accounts['plugin_data'][$this->config->slug]['is_anonymous'] = ['is' => true];
                }
            } else {
                if (isset($info['user_id']) && $info['user_id']) {
                    $user_api = new Freemius_Lite('user', $info['user_id'], $info['user_public_key'], $info['user_secret_key']);
                    $site = (object) map_deep(wp_unslash(isset($_POST['site']) ? $_POST['site'] : []), 'sanitize_text_field');
                    $user_data = (array)$user_api->FS_Api('');
                    $fs_accounts = $this->get_fs_accounts($info['user_id'], $user_data, $site);
                    if (isset($fs_accounts['admin_notices'][$this->config->slug]['activation_pending'])) {
                        unset($fs_accounts['admin_notices'][$this->config->slug]['activation_pending']);
                    }
                } else if ($notice && isset($info['pending_activation'])) {
                    $notice['activation_pending']['message'] = str_replace(['{name}', '{email}'], [$this->plugin_name, wp_get_current_user()->user_email], $notice['activation_pending']['message']);
                    $fs_accounts['admin_notices'][$this->config->slug] = $notice;
                }
                if (isset($fs_accounts['plugin_data'][$this->config->slug]['is_anonymous'])) {
                    unset($fs_accounts['plugin_data'][$this->config->slug]['is_anonymous']);
                }
            }
            update_option('fs_lite_accounts', $fs_accounts);
            wp_send_json_success(wp_parse_args(['config' => $this->config, 'admin_url' => admin_url()], $fs_accounts));
        } catch (\Throwable $th) {
            wp_send_json_error($th->getMessage());
        }
    }

    function get_request($key = null)
    {
        return isset($_GET[$key]) ? sanitize_text_field(wp_unslash($_GET[$key])) :  false;
    }

    function post_request($key = null)
    {
        return isset($_POST[$key]) ? sanitize_text_field(wp_unslash($_POST[$key])) :  false;
    }

    function _deactivate_plugin_hook()
    {
        $api = $this->event_hook();
        if ($api) {
            register_uninstall_hook($this->__FILE__, ['FSActivate', '_uninstall_plugin']);
            $api->plugin_deactivated('?sdk_ver=' . $this->fs_version . '&url=' . site_url(), $this->get_anonymous_id());
        }
    }

    function _activate_plugin_hook($network_wide = false)
    {
        // Show the opt-in screen once, right after this plugin alone was
        // activated by an admin from wp-admin. Never after a bulk or network-wide
        // activation, WP-CLI or an AJAX install, and never once the admin has
        // already answered the opt-in. maybe_redirect_to_opt_in() reads the flag.
        $bulk = isset($_POST['checked']) && is_array($_POST['checked']) && count($_POST['checked']) > 1; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- core verified the bulk-action nonce before activating.
        if (!$network_wide && !$bulk && !$this->has_answered_opt_in() && !wp_doing_ajax() && !(defined('WP_CLI') && WP_CLI) && current_user_can('manage_options')) {
            set_transient("$this->prefix-opt-in-redirect", 1, 60);
        }

        $api = $this->event_hook(true);
        if ($api) {
            $api->plugin_activated('', $this->get_anonymous_id(), $this->version);
        }
    }

    function _uninstall_plugin()
    {
        $api = $this->event_hook();
        if ($api) {
            $api->plugin_uninstall('?sdk_ver=' . $this->fs_version . '&url=' . site_url(), $this->get_anonymous_id());
        }
    }

    function event_hook($is_active = false)
    {
        $site = $this->get_data();
        $plugin_data = $this->get_data('plugin_data');
        if (!$site || !is_object($site) || get_class($site) === '__PHP_Incomplete_Class') {
            return false;
        }
        $site->is_active = $is_active;
        $this->update_store('sites', $site);

        if (!isset($plugin_data->is_site_tracking_allowed) ||  !$plugin_data->is_site_tracking_allowed) {
            return false;
        }

        $api = new Freemius_Lite('install', $site->id, $site->public_key, $site->secret_key);
        return $api;
    }

    function fetch_info()
    {
        $nonce = isset($_POST['nonce']) ? sanitize_text_field(wp_unslash($_POST['nonce'])) : '';
        if (!wp_verify_nonce($nonce, "fs_lite_nonce") || current_user_can('manage_options') === false) {
            wp_send_json_error();
        }

        $plugin_data = [];
        unset($this->config->__FILE__);
        $result = [];
        $thread = sanitize_text_field(isset($_POST['thread']) ? wp_unslash($_POST['thread']) : '');
        if ($thread === "permission_update") {
            $api = new Freemius_Lite();
            $permissions = sanitize_text_field(isset($_POST['permissions']) ? wp_unslash($_POST['permissions']) : '');
            $is_enabled =  sanitize_text_field(isset($_POST['is_enabled']) ? wp_unslash($_POST['is_enabled']) : '') === 'true';
            $fs_accounts = $this->get_fs_accounts();
            $result = $api->permission_update($fs_accounts, $this->config, compact('permissions', 'is_enabled'));
            if (!$result['success']) {
                wp_send_json_error($result['message']);
            }
        }

        wp_send_json_success(wp_parse_args(wp_parse_args($this->extend_config(), []), (array) $this->config));
    }

    function extend_config()
    {
        if (!$this->version) {
            return;
        }
        global $wp_version;
        $user = wp_get_current_user();
        $type = sanitize_text_field(isset($_POST['type']) ? wp_unslash($_POST['type']) : 'form');
        $plugin_data = [];
        $site = [];

        if ($type === 'modal') {
            $fs_accounts = get_option('fs_lite_accounts', []);
            if (isset($fs_accounts['plugin_data'][$this->config->slug])) {
                $plugin_data = $fs_accounts['plugin_data'][$this->config->slug];
            }
            if (isset($fs_accounts['sites'][$this->config->slug])) {
                $site = [
                    'scope' => 'install',
                    'id' => $fs_accounts['sites'][$this->config->slug]->install_id,
                    'public_key' => $fs_accounts['sites'][$this->config->slug]->public_key,
                    'secret_key' => $fs_accounts['sites'][$this->config->slug]->secret_key
                ];
            }
        }

        return [
            'freemius_form_action' => $this->freemius_install_form_action,
            'uid' => $this->get_anonymous_id(),
            'platform_version' => $wp_version,
            'programming_language_version' => phpversion(),
            'user_email' =>  $user->user_email,
            'plugin_version' => $this->version,
            'site_name' => get_bloginfo('name'),
            'admin_url' => admin_url(),
            'site_url' => site_url(),
            'nonce' => wp_create_nonce($this->config->slug . '_activate_new'),
            'is_marketing_allowed' => $this->marketing_allowed,
            'user_first_name' => $user->user_firstname,
            'user_last_name' => $user->user_lastname,
            'plugin_name' => $this->plugin_name,
            'data' => $plugin_data,
            'site' => $site
        ];
    }

    function initialize_opt_in()
    {
        // Only where enqueue_assets() loaded the opt-in form.
        if (!$this->opt_in_assets_loaded) {
            return;
        }
?>
        <script>
            document.addEventListener('DOMContentLoaded', function() {
                if (typeof bsdkOptInFormHandler === 'function') {
                    bsdkOptInFormHandler('<?php echo esc_html($this->prefix) ?>');
                }
            });
        </script>
        <?php
    }


    /**
     * Whether an admin already opted in (a site is connected) or skipped
     * (marked anonymous) for this plugin. The "-opt_in" option this class reads
     * into $this->status is never written, so it cannot tell.
     */
    function has_answered_opt_in()
    {
        $accounts = get_option('fs_lite_accounts', []);
        $slug = $this->config->slug;
        return is_array($accounts) && (!empty($accounts['sites'][$slug]) || isset($accounts['plugin_data'][$slug]['is_anonymous']));
    }

    /**
     * One server-side redirect to the opt-in screen, on the first admin page
     * after a single activation (flag set in _activate_plugin_hook()). The flag
     * is cleared first, so it never happens twice. Skipped when several plugins
     * were activated at once (core then lands on plugins.php?activate-multi=true),
     * in the network admin and in AJAX requests.
     */
    function maybe_redirect_to_opt_in()
    {
        if (!get_transient("$this->prefix-opt-in-redirect")) {
            return;
        }
        delete_transient("$this->prefix-opt-in-redirect");

        if (wp_doing_ajax() || is_network_admin() || isset($_GET['activate-multi']) || $this->has_answered_opt_in() || !current_user_can('manage_options')) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only check of core's redirect flag.
            return;
        }

        wp_safe_redirect(admin_url('admin.php?page=' . dirname($this->base_name) . '-opt-in'));
        exit;
    }

                function opt_in_button($links)
                {
                    $classes = "optInBtn ";
                    $this->marketing_allowed = $this->get_is_all_tracking_allowed();
                    if ($this->marketing_allowed !== null) {
                        $classes .= $this->config->slug;
                    }

                    $opt_in_link =  admin_url("admin.php?page=" . dirname($this->base_name) . '-opt-in');

                    // Translatable with this plugin's text domain (this copy of the SDK ships in parallax-section).
                    $label = $this->marketing_allowed ? __('Opt Out', 'parallax-section') : __('Opt In', 'parallax-section');
                    $settings_link = '<a href="' . esc_url($opt_in_link) . '" class="' . esc_attr($classes) . '" id="' . esc_attr($this->prefix) . 'OptInBtn" data-status="' . esc_attr($this->marketing_allowed ? 'agree' : 'not-allowed') . '">' . esc_html($label) . '</a>';

                    array_unshift($links, $settings_link);
                    return $links;
                }

                function add_opt_in_menu()
                {
                    add_submenu_page('Welcome', $this->plugin_name, $this->plugin_name, 'manage_options', dirname($this->base_name) . '-opt-in', [$this, 'opt_in_form']);
                }

                function opt_in_form()
                {
                    // Read only by older copies of this SDK (their JS redirect); kept so they do not redirect again.
                    update_option("$this->prefix-redirect", true);
                    $this->initialize_fs_accounts();
                        ?>

        <div
            data-nonce="<?php echo esc_attr(wp_create_nonce('fs_lite_nonce')) ?>"
            data-plugin-id="<?php echo esc_attr($this->config->id) ?>"
            data-slug="<?php echo esc_attr($this->config->slug) ?>"
            id="<?php echo esc_attr($this->prefix); ?>OptInForm">
        </div>
        <?php
                }

                function enqueue_assets($hook)
                {
                    // wordpress.org: no admin assets on screens that do not need them.
                    // admin-notice.js only renders the pending-activation notice, so it
                    // loads only while this plugin has one to show (see fs_admin_notice()).
                    if ($this->pending_notice()) {
                        wp_enqueue_script("bsdk-admin-notice", plugin_dir_url(plugin_dir_path(__DIR__)) . 'build/admin-notice.js', ['react', 'react-dom', 'wp-util'], $this->version, true);
                    }

                    if ($hook === 'plugins.php' || $hook === "admin_page_" . dirname($this->base_name) . '-opt-in') {
                        $this->opt_in_assets_loaded = true;
                        wp_enqueue_script("bsdk-opt-in", plugin_dir_url(plugin_dir_path(__DIR__)) . 'build/opt-in-form.js', ['react', 'react-dom', 'wp-util'], $this->version, true);
                        wp_enqueue_style("bsdk-opt-in", plugin_dir_url(plugin_dir_path(__DIR__)) . 'build/opt-in-form.css', [], $this->version);
                        wp_enqueue_style("bsdk-opt-in-style", plugin_dir_url(plugin_dir_path(__DIR__)) . 'build/style-opt-in-form.css', [], $this->version);
                    }
                }

                function initialize_fs_accounts()
                {
                    $fs_accounts = $this->get_fs_accounts();
                    update_option('fs_lite_accounts', $fs_accounts);
                }

                function opt_in_modal()
                {
                    $screen = \get_current_screen();
                    if ($screen->base === 'plugins') {
        ?>
            <div
                id="<?php echo esc_attr($this->prefix) ?>OptInModal"
                data-slug="<?php echo esc_attr($this->config->slug) ?>"
                data-nonce="<?php echo esc_attr(wp_create_nonce('fs_lite_nonce')) ?>"
                data-plugin-id="<?php echo esc_attr($this->config->id) ?>">
            </div>
<?php
                    }
                }

                function get_is_all_tracking_allowed()
                {
                    $fs_accounts = $this->get_fs_accounts();
                    $plugin_data = (object) $fs_accounts['plugin_data'][$this->config->slug] ?? null;

                    if (
                        !$plugin_data ||
                        ($plugin_data->is_anonymous['is'] ?? false) ||
                        isset($fs_accounts['admin_notices'][$this->config->slug]['activation_pending'])
                    ) {
                        return null;
                    }

                    return $plugin_data->is_user_tracking_allowed &&
                        $plugin_data->is_site_tracking_allowed &&
                        $plugin_data->is_events_tracking_allowed &&
                        $plugin_data->is_extensions_tracking_allowed;
                }
            }
