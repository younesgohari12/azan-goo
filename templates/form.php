<?php namespace Loginova; if (!defined('ABSPATH')) exit; ?>
<section class="loginova lv-theme-<?php echo esc_attr($theme); ?><?php echo $fullscreen?' lv-fullscreen':''; ?>" dir="rtl" data-loginova-root data-lv-theme="<?php echo esc_attr($theme); ?>"<?php if($logo): ?> data-lv-custom-logo="1"<?php endif; ?> data-loginova="<?php echo esc_attr(wp_json_encode($cfg)); ?>" style="<?php echo esc_attr(implode(';',$styles)); ?>">
<?php
// The three partials are exact reference body structures (IDs scoped for multiple instances).
ob_start();require LOGINOVA_DIR.'templates/reference-'.$theme.'.php';$reference=ob_get_clean();
if($logo){$reference=preg_replace_callback('~<svg data-lv-id="logoIcon"\b[^>]*>.*?</svg>~s',static function()use($logo){return '<img src="'.esc_url($logo).'" alt="">';},$reference,1);}
if($bg){echo '<img class="lv-custom-bg" src="'.esc_url($bg).'" alt="" aria-hidden="true">';}
echo $reference; // Bundled static markup; user-provided URL attributes escaped above.
?>
<?php if(!$preview): ?><noscript><p class="lv-no-script"><?php echo esc_html('برای استفاده از فرم، جاوااسکریپت را فعال کنید.'); ?></p></noscript><?php endif; ?>
</section>
