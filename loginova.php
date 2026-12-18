<?php
/**
 * Plugin Name: Loginova | لاگینوا
 * Description: مدیریت ورود و ثبت‌نام فارسی با قالب‌های قابل تنظیم و احراز هویت وردپرس.
 * Version: 1.6.0
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Text Domain: loginova
 * Domain Path: /languages
 * License: GPL-2.0-or-later
 */
namespace Loginova;
if (!defined('ABSPATH')) exit;
define('LOGINOVA_VERSION','1.6.0');
define('LOGINOVA_DIR',plugin_dir_path(__FILE__));
define('LOGINOVA_URL',plugin_dir_url(__FILE__));
foreach (['Settings','Database','Sms','Auth','Frontend','Admin','Migration','UserExport','AdminApi'] as $file) require_once LOGINOVA_DIR.'includes/'.$file.'.php';
register_activation_hook(__FILE__,[Database::class,'install']);
register_deactivation_hook(__FILE__,static function(){wp_clear_scheduled_hook('loginova_cleanup');});
add_action('plugins_loaded',static function(){load_plugin_textdomain('loginova',false,dirname(plugin_basename(__FILE__)).'/languages'); Database::upgrade(); Auth::boot(); Frontend::boot(); if(is_admin()){Admin::boot();Migration::boot();UserExport::boot();AdminApi::boot();}});
add_action('loginova_cleanup',[Database::class,'cleanup']);
