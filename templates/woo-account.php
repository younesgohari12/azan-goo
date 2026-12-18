<?php namespace Loginova; if (!defined('ABSPATH')) exit;
// Render only the replacement: do not invoke before_customer_login_form (it is a native form hook).
Frontend::woo_account();
