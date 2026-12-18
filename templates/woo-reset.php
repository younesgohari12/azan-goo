<?php namespace Loginova; if (!defined('ABSPATH')) exit;
echo Frontend::render(['theme'=>Frontend::woo_theme(Settings::get()),'redirect'=>wc_get_page_permalink('myaccount'),'context'=>'woo'],'reset');
