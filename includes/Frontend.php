<?php
namespace Loginova;
if (!defined('ABSPATH')) exit;
final class Frontend {
 public static function boot(){foreach(['login','register','auth','modal','reset','mobile_change'] as $mode)add_shortcode('loginova_'.$mode,static function($a=[])use($mode){return self::render($a,$mode);});add_action('login_init',[self::class,'login_redirect'],100); add_action('template_redirect',[self::class,'restrict']);add_action('init',[self::class,'block']);add_filter('wc_get_template',[self::class,'woo_template'],100,5);add_action('woocommerce_checkout_process',[self::class,'woo_guard']);add_filter('rest_request_before_callbacks',[self::class,'store_guard'],10,3);add_action('show_user_profile',[self::class,'profile']);add_action('edit_user_profile',[self::class,'profile']);add_action('woocommerce_account_dashboard',[self::class,'account_mobile']);add_action('wp_enqueue_scripts',[self::class,'early_assets']);add_action('template_redirect',[self::class,'woo_standalone'],9);add_action('loginova_authenticated',static function($u){$s=Settings::get();$mobile=self::verified_mobile($u->ID);if($s['woo_sync']&&$mobile&&function_exists('WC'))update_user_meta($u->ID,'billing_phone',$mobile);});}
 public static function assets($theme=null){
 wp_enqueue_style('loginova-font',LOGINOVA_URL.'assets/css/fonts.css',[],LOGINOVA_VERSION);
 foreach($theme?[$theme]:['1','2','3'] as $id)wp_enqueue_style('loginova-reference-'.$id,LOGINOVA_URL.'assets/css/reference-'.$id.'.css',['loginova-font'],LOGINOVA_VERSION);
 wp_enqueue_style('loginova-bridge',LOGINOVA_URL.'assets/css/bridge.css',['loginova-font'],LOGINOVA_VERSION);
 wp_enqueue_script('loginova-public',LOGINOVA_URL.'assets/js/loginova.js',[],LOGINOVA_VERSION,true);
 }
 public static function early_assets(){ $s=Settings::get();$p=get_queried_object();if(($p instanceof \WP_Post&&(strpos($p->post_content,'[loginova_')!==false||has_block('loginova/auth',$p)))||(function_exists('is_account_page')&&(($s['woo_account']&&is_account_page())||($s['woo']&&is_checkout()))))self::assets();}
 // Keep the new reference defaults; transfer only explicitly customized text from the previous engine.
 private static function reference_texts($s){$default=Settings::texts();$custom=[];foreach($s['texts'] as $key=>$value)if(is_string($value)&&isset($default[$key])&&$value!==$default[$key])$custom[$key]=$value;
 $aliases=['title'=>['login_title'],'subtitle'=>['login_subtitle'],'login'=>['login_button'],'register'=>['register_link','register_profile_button'],'identifier'=>['multi_placeholder'],'username'=>['username_placeholder'],'email'=>['email_placeholder'],'mobile'=>['mobile_placeholder'],'password'=>['password_placeholder','current_password'],'code'=>['code_placeholder'],'send'=>['login_otp_button','register_button','mobile_button','reset_button'],'resend'=>['otp_resend'],'remember'=>['remember_label'],'success'=>['success_login'],'error'=>['err_required','err_invalid'],'limit'=>['err_rate'],'invalid'=>['err_target'],'email_otp'=>['method_email'],'sms_otp'=>['method_sms'],'password_method'=>['method_password'],'verify'=>['otp_button','otp_continue'],'change_target'=>['otp_change'],'mobile_change_title'=>['mobile_title'],'mobile_change_subtitle'=>['mobile_subtitle']];
 foreach($aliases as $old=>$keys)if(isset($custom[$old]))foreach($keys as $new)if(!isset($custom[$new]))$custom[$new]=$custom[$old];if(isset($custom['timer']))$custom['otp_resend_in']=str_replace('{seconds}','{s}',$custom['timer']);return $custom;}
 public static function account_mobile(){if(Settings::get()['woo']&&Settings::get()['sms_otp']&&is_user_logged_in())echo self::render([],'mobile_change');}
 public static function profile($user){$mobile=self::verified_mobile($user->ID);if($mobile)echo '<h2>شماره تأییدشده لاگینوا</h2><p dir="ltr">'.esc_html($mobile).'</p>';if($user->ID===get_current_user_id()&&Settings::get()['sms_otp'])echo '<p>برای تأیید شماره جدید، به صفحه حساب کاربری حاوی شورت‌کد [loginova_mobile_change] مراجعه کنید.</p>';}
 public static function verified_mobile($uid){global $wpdb;return (string)$wpdb->get_var($wpdb->prepare('SELECT mobile FROM '.Database::table('identity').' WHERE user_id=%d',$uid));}
 public static function block(){if(function_exists('register_block_type')){wp_register_script('loginova-block',LOGINOVA_URL.'assets/js/block.js',['wp-blocks','wp-element','wp-server-side-render'],LOGINOVA_VERSION,true);register_block_type('loginova/auth',['api_version'=>2,'editor_script'=>'loginova-block','render_callback'=>static function(){return self::render();}]);}}
 public static function digits_active(){if(defined('DIGITS_VERSION')||class_exists('Digits'))return true;foreach((array)get_option('active_plugins',[]) as $p)if(strpos(strtolower($p),'digits/')===0)return true;return false;}
 public static function page(){ $s=Settings::get();$p=$s['page_id']?get_post($s['page_id']):null;return $p&&$p->post_status==='publish'&&(has_shortcode($p->post_content,'loginova_auth')||has_shortcode($p->post_content,'loginova_login')||has_block('loginova/auth',$p))?get_permalink($p):'';}
 // A plain wp-login.php request is a public login. WordPress auth_redirect() supplies
 // redirect_to (and usually reauth) for a protected admin request.
 public static function native_requested(){return isset($_GET['loginova_native'])||(defined('LOGINOVA_FORCE_NATIVE')&&LOGINOVA_FORCE_NATIVE);}
 public static function can_render(){return is_ssl()||(defined('LOGINOVA_ALLOW_INSECURE_DEV')&&LOGINOVA_ALLOW_INSECURE_DEV);}
 public static function requested_redirect(){ $r=$_GET['redirect_to']??'';if(!is_string($r))return ''; $r=wp_unslash($r);if(substr($r,0,1)==='/'&&substr($r,0,2)!=='//'){$home=wp_parse_url(home_url('/'));$r=$home['scheme'].'://'.$home['host'].(isset($home['port'])?':'.$home['port']:'').$r;}return Settings::local_url($r)?$r:'';}
 public static function is_admin_destination($url){if(!is_string($url)||$url==='')return false;$parts=wp_parse_url($url);$admin=wp_parse_url(admin_url('/'));if(!is_array($parts)||!is_array($admin))return false;$path=rtrim(rawurldecode($parts['path']??''),'/');$base=rtrim($admin['path']??'/wp-admin','/');return $path===$base||strpos($path,$base.'/')===0;}
 public static function methods($s){$out=[];if(!empty($s['password']))$out[]='password';if(!empty($s['sms_otp'])&&Settings::secret($s['provider']??''))$out[]='sms_otp';if(!empty($s['email_otp']))$out[]='email_otp';return $out;}
 // Delivery readiness is independent of permission to log in through an OTP.
 public static function channels($s,$choice){
  if($choice==='inherit')return array_values(array_intersect(['sms_otp','email_otp'],self::methods($s)));
  $out=[];
  if(in_array($choice,['sms','both'],true)&&Settings::secret($s['provider']??''))$out[]='sms_otp';
  if(in_array($choice,['email','both'],true))$out[]='email_otp';
  return $out;
 }
 public static function login_methods($s){
  $out=self::methods($s);
  if(!empty($s['mfa_enabled'])&&!empty($s['password'])&&self::mfa_channels($s))$out[]='mfa';
  return $out;
 }
 public static function mfa_channels($s){
  if(empty($s['mfa_enabled'])||empty($s['password']))return [];
  $choice=$s['mfa_channel']??'auto';
  return self::channels($s,$choice==='auto'?'both':$choice);
 }
 // Registration is an explicit plugin opt-in; native membership switches remain unchanged.
 public static function registration_methods($s){
  if(empty($s['registration']))return [];
  $choice=$s['registration_channels']??'inherit';$m=self::channels($s,$choice);$out=[];
  $login=self::methods($s);
  foreach(['sms_otp'=>'mobile','email_otp'=>'email'] as $method=>$type){
   if(!in_array($method,$m,true)||($type==='mobile'&&self::digits_active()))continue;
   if(in_array($method,$login,true)||(!empty($s['password'])&&!empty($s['password_identifiers'][$type])))$out[]=$method;
  }
  if($choice!=='inherit')return $out;
  // With password+email enabled, email verification may be used for registration only.
  if(!$out&&!empty($s['password'])&&!empty($s['password_identifiers']['email']))$out[]='email_otp';
  return $out;
 }
 public static function registration_password_required($s,$type){return !empty($s['set_password'])||(!empty($s['password'])&&!empty($s['password_identifiers'][$type]))||($type==='email'&&!in_array('email_otp',self::methods($s),true));}
 public static function reset_methods($s){if(empty($s['replace_reset']))return []; $out=[];if(!empty($s['reset_otp']))$out=self::channels($s,$s['recovery_channels']??'inherit');$out[]='email_link';return $out;}
 public static function otp_ready($s,$register=false){if($register)return (bool)self::registration_methods($s);return count(array_diff(self::methods($s),['password']))>0;}
 public static function login_mode($s,$action,$redirect){if(self::native_requested()||!self::can_render()||is_user_logged_in()||($_SERVER['REQUEST_METHOD']??'')!=='GET'||isset($_REQUEST['interim-login'])||isset($_GET['checkemail'])||isset($_GET['registration'])||isset($_GET['redirect_to'])&&$redirect==='')return '';if(self::is_admin_destination($redirect)){return $action==='login'&&$s['replace_admin']&&$s['password']?'admin':'';}if(isset($_REQUEST['reauth']))return '';if($action==='login'&&$s['replace_login']&&($s['password']||self::otp_ready($s)))return 'login';if($action==='register'&&$s['replace_register']&&self::registration_methods($s))return 'register';if(in_array($action,['lostpassword','retrievepassword'],true)&&self::reset_methods($s))return 'reset';return '';}
 // Redeem standard WordPress email reset links in the active theme for public accounts.
 // Sensitive query parameters are exchanged for a short-lived HttpOnly cookie, then removed from the URL.
 private static function email_reset_route($s,$action){
  if(!in_array($action,['rp','resetpass'],true)||empty($s['replace_reset'])||self::native_requested()||!self::can_render()||is_user_logged_in()||($_SERVER['REQUEST_METHOD']??'')!=='GET')return;
  if(isset($_GET['key'],$_GET['login'])&&is_string($_GET['key'])&&is_string($_GET['login'])){
   $login=wp_unslash($_GET['login']);$key=wp_unslash($_GET['key']);
   $u=Auth::email_link_user($login,$key);
   if(!$u)return; // Admins, incompatible accounts and invalid links remain with core.
   if(!Auth::store_email_link($login,$key))return;
   nocache_headers();header('Referrer-Policy: no-referrer');wp_safe_redirect(add_query_arg(['action'=>'rp','loginova_reset'=>'1'],site_url('wp-login.php','login')));exit;
  }
  if(!isset($_GET['loginova_reset'])||$_GET['loginova_reset']!=='1')return;
  nocache_headers();header('Referrer-Policy: no-referrer');header('X-Robots-Tag: noindex, nofollow',true);
  $mode=Auth::email_link_cookie_user()?'link_reset':'link_expired';
  $theme=$s['theme'];
  $html=self::render(['theme'=>$theme,'context'=>'core','fullscreen'=>true],$mode);
  require LOGINOVA_DIR.'templates/login-page.php';exit;
 }
 public static function login_redirect(){ $s=Settings::get();$action=isset($_REQUEST['action'])&&is_string($_REQUEST['action'])?sanitize_key($_REQUEST['action']):'login';if(isset($_REQUEST['action'])&&!is_string($_REQUEST['action']))return;self::email_reset_route($s,$action);$redirect=self::requested_redirect();$mode=self::login_mode($s,$action,$redirect);if(!$mode)return;nocache_headers();header('X-Robots-Tag: noindex, nofollow',true);$html=self::render(['redirect'=>$redirect,'context'=>$mode==='admin'?'admin':'core','fullscreen'=>true],$mode==='admin'?'login':$mode);require LOGINOVA_DIR.'templates/login-page.php';exit;}
 public static function woo_theme($s){return $s['woo_theme']==='inherit'?$s['theme']:$s['woo_theme'];}
 // WooCommerce applies wc_get_template after resolving the theme override and cache.
 // Replacing that exact template removes the native form instead of adding a second form.
 public static function woo_template($template,$name,$args=[],$template_path='',$default_path=''){if(is_user_logged_in()||self::native_requested()||!self::can_render()||is_admin()||wp_doing_ajax())return $template;$s=Settings::get();if($s['woo_account']&&$name==='myaccount/form-login.php'&&($s['password']||self::otp_ready($s)))return LOGINOVA_DIR.'templates/woo-account.php';if($s['woo_account']&&$name==='myaccount/form-lost-password.php'&&!self::woo_reset_token()&&self::reset_methods($s))return LOGINOVA_DIR.'templates/woo-reset.php';if($s['woo']&&$name==='checkout/form-login.php'&&($s['password']||self::otp_ready($s))&&get_option('woocommerce_enable_checkout_login_reminder')==='yes')return LOGINOVA_DIR.'templates/woo-checkout.php';return $template;}
 public static function restrict(){if(is_user_logged_in()||is_admin()||wp_doing_ajax()||wp_doing_cron()||is_feed()||is_preview()||(defined('REST_REQUEST')&&REST_REQUEST)||(defined('XMLRPC_REQUEST')&&XMLRPC_REQUEST)||isset($_GET['wc-api'])||($_SERVER['REQUEST_METHOD']??'')!=='GET')return;$s=Settings::get();$url=self::page()?:wp_login_url();$p=get_queried_object();if((function_exists('is_account_page')&&is_account_page())||($s['page_id']&&is_page($s['page_id']))||in_array(get_queried_object_id(),$s['exceptions'],true)||($p instanceof \WP_Post&&(has_shortcode($p->post_content,'loginova_reset')||has_shortcode($p->post_content,'loginova_register')||has_shortcode($p->post_content,'loginova_login')||has_shortcode($p->post_content,'loginova_auth'))))return;if(function_exists('is_checkout')&&is_checkout()&&(is_wc_endpoint_url('order-pay')||is_wc_endpoint_url('order-received')))return;$rule=$s['required'];$term_match=!empty($s['protected_terms'])&&(((is_category()||is_tax('product_cat'))&&in_array(get_queried_object_id(),$s['protected_terms'],true))||(is_singular('post')&&has_term($s['protected_terms'],'category'))||(is_singular('product')&&has_term($s['protected_terms'],'product_cat')));$match=$rule==='all'||($rule==='selected'&&(in_array(get_queried_object_id(),$s['protected'],true)||$term_match))||($rule==='account'&&function_exists('is_account_page')&&is_account_page())||($rule==='checkout'&&function_exists('is_checkout')&&is_checkout());if(!$match||!apply_filters('loginova_require_login',true,$rule))return;$request=$_SERVER['REQUEST_URI']??'/';$target=home_url('/');if(is_string($request)&&substr($request,0,1)==='/'&&substr($request,0,2)!=='//'){$h=wp_parse_url(home_url('/'));$target=$h['scheme'].'://'.$h['host'].(isset($h['port'])?':'.$h['port']:'').$request;}wp_safe_redirect(add_query_arg('redirect_to',$target,$url));exit;}
 public static function woo_account(){ $s=Settings::get();echo self::render(['theme'=>self::woo_theme($s),'redirect'=>wc_get_page_permalink('myaccount'),'context'=>'woo'],'auth');}
 public static function woo_reset_token(){return isset($_GET['key'])||isset($_GET['reset-link-sent'])||isset($_GET['show-reset-form'])||isset($_GET['reset-password']);}
 public static function woo_standalone(){if(!function_exists('is_account_page')||!is_account_page()||is_user_logged_in()||self::native_requested()||!self::can_render()||is_admin()||wp_doing_ajax()||wp_doing_cron())return;$s=Settings::get();if(empty($s['woo_account']))return;$method=$_SERVER['REQUEST_METHOD']??'GET';if($method!=='GET'||self::woo_reset_token())return;$mode='auth';if(function_exists('is_wc_endpoint_url')&&is_wc_endpoint_url('lost-password')){if(!self::reset_methods($s))return;$mode='reset';}elseif((function_exists('is_wc_endpoint_url')&&is_wc_endpoint_url())||!($s['password']||self::otp_ready($s)))return;$theme=self::woo_theme($s);$redirect=wc_get_page_permalink('myaccount');$html=self::render(['theme'=>$theme,'redirect'=>$redirect,'context'=>'woo','fullscreen'=>true],$mode==='reset'?'reset':'auth');nocache_headers();header('X-Robots-Tag: noindex, nofollow',true);require LOGINOVA_DIR.'templates/login-page.php';exit;}
 public static function woo_checkout(){ $s=Settings::get();echo self::render(['theme'=>self::woo_theme($s),'redirect'=>wc_get_checkout_url(),'mode'=>$s['woo_modal']?'modal':'auth','context'=>'checkout'],'auth');}
 public static function store_guard($response,$handler,$request){if($response!==null||is_user_logged_in())return $response;if(in_array(Settings::get()['required'],['checkout','all'],true)&&$request->get_method()==='POST'&&preg_match('~^/wc/store/v[0-9]+/checkout/?$~D',$request->get_route()))return new \WP_Error('loginova_login_required','برای ثبت سفارش، ابتدا وارد حساب کاربری خود شوید.',['status'=>401]);return $response;}
 public static function woo_guard(){if(!is_user_logged_in()&&in_array(Settings::get()['required'],['checkout','all'],true))wc_add_notice('برای ثبت سفارش، ابتدا وارد حساب کاربری خود شوید.','error');}
 public static function render($atts=[],$mode='auth',$preview=false){$s=Settings::get();$atts=shortcode_atts(['theme'=>$s['theme'],'redirect'=>'','mode'=>$mode,'context'=>'','fullscreen'=>false],(array)$atts);$theme=in_array((string)$atts['theme'],['1','2','3'],true)?(string)$atts['theme']:$s['theme'];if($mode==='mobile_change'&&!$preview&&(!is_user_logged_in()||!$s['sms_otp']||!Settings::secret()||array_diff(wp_get_current_user()->roles,['subscriber','customer'])))return '';if(is_user_logged_in()&&!$preview&&$mode!=='mobile_change')return '<p class="loginova-signed">'.esc_html(Settings::text('success')).' <a href="'.esc_url(wp_logout_url(Settings::destination('logout'))).'">'.esc_html(Settings::text('logout')).'</a></p>';
 $context=$atts['context'];$redirect=$atts['redirect'];if(!$redirect)$redirect=self::requested_redirect();if(!Settings::local_url($redirect))$redirect='';
 $methods=self::login_methods($s);$register_methods=self::registration_methods($s);$reset_methods=self::reset_methods($s);
 if($preview){$methods=['password','sms_otp','email_otp'];if(!empty($s['mfa_enabled']))$methods[]='mfa';$register_methods=['sms_otp','email_otp'];$reset_methods=['sms_otp','email_otp','email_link'];}
 if(!$preview&&in_array($context,['core','woo'],true)&&!$s['replace_register'])$register_methods=[];
 if($context==='admin'){$methods=['password'];$register_methods=[];$reset_methods=[];}
 if($context==='checkout')$register_methods=[];
 $reg=(bool)$register_methods;$reset=(bool)$reset_methods;
 $mode=in_array($mode,['mobile_change','link_reset','link_expired'],true)?$mode:($mode==='reset'&&$reset?'reset':($mode==='register'&&$reg?'register':'login'));
 if($mode==='mobile_change'){$methods=['sms_otp'];$register_methods=[];$reset_methods=[];$reg=false;$reset=false;}
 $cfg=[
 'admin_native'=>$context==='admin','methods'=>$methods,'default'=>$context==='admin'?'password':$s['default_method'],
 'register'=>$reg,'register_sms'=>in_array('sms_otp',$register_methods,true),'register_methods'=>$register_methods,
 'register_password_required'=>['mobile'=>self::registration_password_required($s,'mobile'),'email'=>self::registration_password_required($s,'email')],
 'reset'=>$reset,'reset_methods'=>$reset_methods,'set_password'=>$s['set_password'],'remember'=>$s['remember'],'identifiers'=>$s['password_identifiers'],
 'pending_mobile'=>$mode==='mobile_change'?Auth::mobile((string)get_user_meta(get_current_user_id(),'_loginova_pending_mobile',true)):'',
 'mode'=>$mode,'fields'=>$s['fields'],'texts'=>self::reference_texts($s),'redirect'=>$redirect,'ajax'=>admin_url('admin-ajax.php'),'preview'=>$preview,
 'native'=>add_query_arg('loginova_native','1',wp_login_url($redirect)),
 'forgot'=>add_query_arg('loginova_native','1',($context==='woo'&&function_exists('wc_get_account_endpoint_url'))?wc_get_account_endpoint_url('lost-password'):wp_lostpassword_url($redirect)),
 'native_register'=>!$reg&&$context!=='admin'&&$context!=='checkout'&&(($context==='woo'&&get_option('woocommerce_enable_myaccount_registration')==='yes')||($context!=='woo'&&get_option('users_can_register')))?add_query_arg('loginova_native','1',$context==='woo'?wc_get_page_permalink('myaccount'):wp_registration_url()):''];
 self::assets($theme);
 $d=$s['designs'][$theme]??[];$styles=[];foreach(['primary','secondary'] as $k)if(!empty($d[$k]))$styles[]='--ln-'.$k.':'.$d[$k];if(isset($d['radius'])&&$d['radius']!=='')$styles[]='--ln-radius:'.(int)$d['radius'].'px';if(isset($d['shadow'])&&$d['shadow']!=='')$styles[]='--ln-shadow:'.((int)$d['shadow']/100);if(!empty($d['font']))$styles[]='--ln-font:'.$d['font'];if(!empty($d['size']))$styles[]='--ln-size:'.(int)$d['size'].'px';$logo=!empty($d['logo'])?wp_get_attachment_image_url($d['logo'],'thumbnail'):'';$bg=!empty($d['background'])?wp_get_attachment_image_url($d['background'],'large'):'';
 $fullscreen=!empty($atts['fullscreen'])||$preview;$modal=($atts['mode']==='modal');ob_start();if($modal){echo '<div class="ln-modal-wrap"><button type="button" class="ln-open">'.esc_html(Settings::text('login')).'</button><dialog class="ln-dialog"><button type="button" class="ln-close">'.esc_html(Settings::text('close')).'</button>';}
 require LOGINOVA_DIR.'templates/form.php';if($modal)echo '</dialog></div>';return ob_get_clean();}
}
