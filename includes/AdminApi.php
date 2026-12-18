<?php
namespace Loginova;
if (!defined('ABSPATH')) exit;

/** Authenticated, same-site JSON control plane for the replaceable admin UI. */
final class AdminApi {
 const ACTION = 'loginova_admin_api';
 const SCHEMA = 1;
 public static function boot(){add_action('wp_ajax_'.self::ACTION,[self::class,'handle']);}
 public static function client_config(){return ['ajaxUrl'=>admin_url('admin-ajax.php'),'nonce'=>wp_create_nonce(self::ACTION),'action'=>self::ACTION,'schema'=>self::SCHEMA,'version'=>LOGINOVA_VERSION];}
 private static function error($code,$message,$status=400,$extra=[]){return new \WP_Error($code,$message,array_merge($extra,['status'=>$status]));}
 private static function result($value){if(is_wp_error($value)){$data=(array)$value->get_error_data();$status=(int)($data['status']??400);unset($data['status']);wp_send_json_error(array_merge($data,['code'=>$value->get_error_code(),'message'=>$value->get_error_message()]),$status);}wp_send_json_success($value);}
 public static function handle(){
  nocache_headers();
  if(!current_user_can('manage_options'))self::result(self::error('forbidden','دسترسی مجاز نیست.',403));
  if(($_SERVER['REQUEST_METHOD']??'')!=='POST')self::result(self::error('method','فقط درخواست POST مجاز است.',405));
  if(!check_ajax_referer(self::ACTION,'nonce',false))self::result(self::error('nonce','نشست منقضی شده است. صفحه را دوباره بارگذاری کنید.',403));
  $op=isset($_POST['op'])&&is_string($_POST['op'])?wp_unslash($_POST['op']):'';
  $raw=isset($_POST['payload'])&&is_string($_POST['payload'])?wp_unslash($_POST['payload']):'{}';
  if(strlen($raw)>500000)self::result(self::error('size','داده بیش از حد بزرگ است.',413));
  $params=json_decode($raw,true,32);
  if(!is_array($params)||json_last_error()!==JSON_ERROR_NONE)self::result(self::error('json','داده نامعتبر است.'));
  try{$value=self::dispatch($op,$params);}catch(\Throwable $e){$value=self::error('server','خطای داخلی؛ دوباره تلاش کنید.',500);}
  self::result($value);
 }
 private static function dispatch($op,$p){
  switch($op){
   case 'bootstrap':return self::bootstrap();
   case 'settings.save':return self::mutate($p,static function($s)use($p){$v=self::candidate($s,$p['patch']??null);if(is_wp_error($v))return $v;return self::save($s,$v,$p);});
   case 'sms.save':return self::sms_save($p);
   case 'sms.clear':return self::sms_clear($p);
   case 'sms.test':return self::sms_test($p);
   case 'email.test':return self::email_test($p);
   case 'dashboard':return self::dashboard();
   case 'reports.list':return self::reports($p);
   case 'users.list':return self::users($p);
   case 'content.search':return self::content($p);
   case 'page.create':return self::page_create($p);
   case 'settings.import.preview':return self::import_preview($p);
   case 'settings.import.apply':return self::import_apply($p);
   case 'settings.restore':return self::restore($p);
   case 'migration.preview':return Migration::prepare_mapping($p['csv']??null);
   case 'migration.apply':return Migration::apply_mapping(!empty($p['confirm'])&&$p['confirm']===true,$p['token']??'');
   case 'migration.rollback':return ($p['confirm']??false)===true?Migration::rollback_mapping():self::error('confirm','تأیید لازم است.');
   default:return self::error('operation','عملیات ناشناخته است.',404);
  }
 }
 public static function groups(){return [
  'general'=>['page_id','replace_login','replace_admin','replace_register','replace_reset'],
  'auth'=>['registration','password','email_otp','sms_otp','default_method','password_identifiers','reset_otp','registration_channels','recovery_channels','mfa_enabled','mfa_channel','set_password','remember'],
  'design'=>['theme','woo_theme','designs','texts','fields'],
  'sms'=>['provider','sender','pattern','parameter'],
  'messages'=>['email_subject','message','messages'],
  'woo'=>['woo_account','woo','woo_modal','woo_sync'],
  'access'=>['required','protected','exceptions','redirect','register_redirect','logout_redirect','reset_redirect','protected_terms','role_redirects'],
  'security'=>['ttl','cooldown','daily','retention','attempts']
 ];}
 private static function rev($s){return Database::hash(wp_json_encode([$s,get_option('loginova_secret',''),get_option('loginova_secret_provider',''),(bool)Settings::secret($s['provider'])]));}
 private static function mutate($p,$fn){
  if(!Database::lock('admin-settings'))return self::error('busy','تنظیمات در حال ذخیره است.',409);
  try{$s=Settings::get();if(!is_string($p['revision']??null)||!hash_equals(self::rev($s),$p['revision']))return self::error('conflict','تنظیمات تغییر کرده است. صفحه را تازه‌سازی کنید.',409);return $fn($s);}finally{Database::unlock('admin-settings');}
 }
 private static function sms_rev($s){return Database::hash(wp_json_encode([$s['provider'],$s['sender'],$s['pattern'],$s['parameter'],$s['messages'],get_option('loginova_secret',''),get_option('loginova_secret_provider',''),(bool)Settings::secret($s['provider'])]));}
 private static function status($s){$key=Settings::secret($s['provider']);$managed=defined('LOGINOVA_SMS_KEY')&&defined('LOGINOVA_SMS_PROVIDER')&&LOGINOVA_SMS_PROVIDER===$s['provider'];
  $test=get_option('loginova_admin_sms_test',[]);if(!is_array($test)||($test['revision']??'')!==self::sms_rev($s))$test=[];
  return ['https'=>Frontend::can_render(),'ssl'=>is_ssl(),'password'=>(bool)$s['password'],'email_enabled'=>(bool)$s['email_otp'],'sms_enabled'=>(bool)$s['sms_otp']&&$key!=='','sms_key_saved'=>$key!=='','sms_key_managed'=>$managed,'sms_key_storage_available'=>function_exists('sodium_crypto_secretbox'),'registration_wp'=>(bool)get_option('users_can_register'),'registration_woo'=>get_option('woocommerce_enable_myaccount_registration')==='yes','registration_ready'=>(bool)Frontend::registration_methods($s),'reset_ready'=>(bool)Frontend::reset_methods($s),'login_methods'=>Frontend::login_methods($s),'mfa_channels'=>Frontend::mfa_channels($s),'mfa_ready'=>in_array('mfa',Frontend::login_methods($s),true),'registration_methods'=>Frontend::registration_methods($s),'reset_methods'=>Frontend::reset_methods($s),'woo'=>class_exists('WooCommerce'),'digits'=>Frontend::digits_active(),'custom_page'=>Frontend::page()?:'','xlsx'=>class_exists('PharData'),'users_allowed'=>current_user_can('list_users'),'backup'=>is_array(get_option('loginova_backup',null)),'migration_backup'=>(bool)get_option('loginova_migration_backup',[]),'sms_test'=>$test?['accepted'=>(bool)$test['accepted'],'at'=>(int)$test['at']]:null];
 }
 private static function state(){ $s=Settings::get();return ['settings'=>array_intersect_key($s,Settings::defaults()),'revision'=>self::rev($s),'status'=>self::status($s)];}
 private static function bootstrap(){
  $providers=[];$all=SmsProviderRegistry::all();foreach(SmsProviderRegistry::catalog() as $id=>$name)$providers[]=['id'=>$id,'label'=>$name,'supported'=>isset($all[$id]),'pattern_only'=>$id==='faraz','secret_format'=>$id==='melipayamak'?'username:password':'api_key'];foreach($all as $id=>$v)if(!isset(SmsProviderRegistry::catalog()[$id]))$providers[]=['id'=>$id,'label'=>$v['label']??$id,'supported'=>true,'pattern_only'=>false,'secret_format'=>'api_key'];
  $roles=[];foreach(wp_roles()->roles as $id=>$r)$roles[]=['id'=>$id,'label'=>translate_user_role($r['name'])];
  $preview=[];foreach(['1','2','3'] as $id)$preview[$id]=html_entity_decode(wp_nonce_url(add_query_arg(['action'=>'loginova_preview','theme'=>$id],admin_url('admin-post.php')),'loginova_preview'),ENT_QUOTES,'UTF-8');
  return array_merge(self::state(),['schema'=>self::SCHEMA,'version'=>LOGINOVA_VERSION,'groups'=>self::groups(),'defaults'=>Settings::defaults(),'providers'=>$providers,'roles'=>$roles,'columns'=>UserExport::columns(),'urls'=>['preview'=>$preview,'login'=>wp_login_url(),'recovery'=>add_query_arg('loginova_native','1',wp_login_url()),'wp_general'=>admin_url('options-general.php'),'legacy'=>add_query_arg(['page'=>'loginova','legacy'=>1],admin_url('admin.php')),'admin_post'=>admin_url('admin-post.php'),'users_export_nonce'=>wp_create_nonce('loginova_users_export'),'reports_export_nonce'=>wp_create_nonce('loginova_csv'),'settings_export_nonce'=>wp_create_nonce('loginova_export')],'shortcodes'=>['[loginova_auth]','[loginova_login]','[loginova_register]','[loginova_modal]','[loginova_reset]','[loginova_mobile_change]']]);
 }
 /** Patch shape is strict. Unknown keys and nested arrays cannot reach Settings::sanitize. */
 public static function candidate($s,$patch){
  if(!is_array($patch))return self::error('patch','تنظیمات نامعتبر است.');
  $d=Settings::defaults();$valid=array_merge(...array_values(self::groups()));
  $bools=['replace_login','replace_admin','replace_register','replace_reset','woo_account','woo','woo_modal','woo_sync','email_otp','sms_otp','registration','password','reset_otp','mfa_enabled','set_password','remember'];
  $numbers=['page_id','redirect','register_redirect','logout_redirect','reset_redirect','ttl','cooldown','daily','retention','attempts'];
  $lists=['protected','exceptions','protected_terms'];
  $strings=['theme','woo_theme','default_method','registration_channels','recovery_channels','mfa_channel','required','provider','sender','pattern','parameter','email_subject','message'];
  foreach($patch as $k=>$v){
   if(!in_array($k,$valid,true))return self::error('unknown_field','فیلد تنظیمات ناشناخته است.');
   if(in_array($k,$bools,true)){if(!self::bool_value($v))return self::field_error($k);$s[$k]=(int)(bool)$v;}
   elseif(in_array($k,$numbers,true)){if(!self::integer($v))return self::field_error($k);$s[$k]=(int)$v;}
   elseif(in_array($k,$lists,true)){if(!is_array($v)||count($v)>1000)return self::field_error($k);foreach($v as $id)if(!self::integer($id))return self::field_error($k);$s[$k]=array_values($v);}
   elseif(in_array($k,$strings,true)){if(!is_string($v)||strlen($v)>8000)return self::field_error($k);$s[$k]=$v;}
   elseif($k==='role_redirects'){if(!is_array($v)||count($v)>200)return self::field_error($k);foreach($v as $role=>$id)if(!is_string($role)||!get_role($role)||!self::integer($id))return self::field_error($k);$s[$k]=$v;}
   elseif($k==='texts'){if(!is_array($v))return self::field_error($k);foreach($v as $key=>$value){if(!isset($d['texts'][$key])||!is_string($value)||strlen($value)>4000)return self::field_error($k);$s[$k][$key]=$value;}}
   elseif($k==='password_identifiers'){if(!is_array($v))return self::field_error($k);foreach($v as $key=>$value){if(!isset($d[$k][$key])||!self::bool_value($value))return self::field_error($k);$s[$k][$key]=(int)(bool)$value;}}
   elseif($k==='messages'||$k==='fields'||$k==='designs'){
    if(!is_array($v))return self::field_error($k);
    foreach($v as $key=>$row){
     if(!is_array($row)||($k==='designs'?!in_array((string)$key,['1','2','3'],true):!isset($d[$k][$key])))return self::field_error($k);
     $map=$k==='messages'?['body'=>'text','pattern'=>'text','label'=>'ignored']:($k==='fields'?['enabled'=>'bool','required'=>'bool','placeholder'=>'text','min'=>'int','max'=>'int']:['primary'=>'text','secondary'=>'text','logo'=>'int','background'=>'int','radius'=>'int_or_empty','shadow'=>'int_or_empty','font'=>'text','size'=>'int_or_empty']);
     foreach($row as $name=>$value){
      $type=$map[$name]??'';if($type==='ignored')continue;
      if(($type==='bool'&&!self::bool_value($value))||($type==='text'&&(!is_string($value)||strlen($value)>8000))||($type==='int'&&!self::integer($value))||($type==='int_or_empty'&&$value!==''&&!self::integer($value))||$type==='')return self::field_error($k);
      $s[$k][$key][$name]=$type==='bool'?(int)(bool)$value:$value;
     }
    }
   }
  }
  return $s;
 }
 private static function bool_value($v){return is_bool($v)||$v===0||$v===1||$v==='0'||$v==='1';}
 private static function integer($v){return (is_int($v)&&$v>=0&&$v<=2147483647)||(is_string($v)&&ctype_digit($v)&&strlen($v)<=10&&(float)$v<=2147483647);}
 private static function field_error($k){return self::error('invalid_field','مقدار این تنظیم معتبر نیست.',400,['field'=>$k]);}
 private static function validate($old,$s,$p,$allow_unready_sms=false){
  foreach(['theme'=>['1','2','3'],'woo_theme'=>['inherit','1','2','3'],'required'=>['none','all','selected','account','checkout'],'default_method'=>['password','email_otp','sms_otp'],'registration_channels'=>['inherit','sms','email','both'],'recovery_channels'=>['inherit','sms','email','both'],'mfa_channel'=>['auto','sms','email']] as $k=>$choices)if(!in_array((string)$s[$k],$choices,true))return self::field_error($k);
  if($s['provider']!==''&&!isset(SmsProviderRegistry::all()[$s['provider']]))return self::field_error('provider');
  if(!$s['password']&&!$s['email_otp']&&!$s['sms_otp'])return self::error('no_method','حداقل یک روش ورود را فعال کنید.');
  if(!empty($s['sms_otp'])&&!$allow_unready_sms&&!Settings::secret($s['provider']))return self::error('sms_key','ابتدا کلید پیامک را ذخیره کنید.',400,['field'=>'sms_otp']);
  if(!empty($s['password'])&&!array_filter($s['password_identifiers']))return self::field_error('password_identifiers');
  if(empty($s[$s['default_method']]))return self::error('default_method','روش پیش‌فرض باید فعال باشد.',400,['field'=>'default_method']);
  if(!empty($s['replace_admin'])&&empty($s['password']))return self::error('admin_password','ورود مدیر فقط با رمز استاندارد مجاز است.');
  if($s['required']==='selected'&&!$s['protected']&&!$s['protected_terms'])return self::field_error('protected');
  foreach($s['messages'] as $m)if(strpos($m['body']??'','{code}')===false)return self::error('template_code','قالب پیام باید متغیر {code} داشته باشد.',400,['field'=>'messages']);
  $risky=(!$old['registration']&&$s['registration'])||(!$old['replace_admin']&&$s['replace_admin'])||($old['password']&&!$s['password'])||($old['required']!==$s['required']&&$s['required']!=='none')||($s['required']!=='none'&&($old['protected']!==$s['protected']||$old['protected_terms']!==$s['protected_terms']||$old['exceptions']!==$s['exceptions']||$old['page_id']!==$s['page_id']));
  if($risky&&($p['confirm_risk']??false)!==true)return self::error('confirm_risk','این تغییر بر دسترسی یا ثبت‌نام عمومی اثر دارد. ابتدا تغییرات و مسیر اضطراری را بررسی و سپس تأیید کنید.',409);
  return true;
 }
 private static function persist($value){if(!Settings::persist($value))return self::error('save_failed','ذخیره تنظیمات انجام نشد.',500);return self::state();}
 private static function save($old,$s,$p){
  if($old['provider']!==$s['provider'])return self::error('sms_save','برای تغییر ارائه‌دهنده از بخش پیامک استفاده کنید.');
  $check=self::validate($old,$s,$p);if(is_wp_error($check))return $check;
  return self::persist($s);
 }
 private static function sms_save($p){return self::mutate($p,static function($old)use($p){
  if(!Frontend::can_render())return self::error('https','برای ارسال کلید پیامکی HTTPS لازم است.',403);
  $patch=$p['patch']??null;if(!is_array($patch)||array_diff(array_keys($patch),self::groups()['sms']))return self::field_error('sms');
  $s=self::candidate($old,$patch);if(is_wp_error($s))return $s;
  $key=$p['secret']??'';if(!is_string($key)||strlen($key)>1000||preg_match('/[\r\n]/',$key))return self::field_error('secret');$key=trim($key);
  if($s['provider']!==''&&!isset(SmsProviderRegistry::all()[$s['provider']]))return self::field_error('provider');
  if($key!==''&&($s['provider']===''||(defined('LOGINOVA_SMS_KEY')&&defined('LOGINOVA_SMS_PROVIDER')&&LOGINOVA_SMS_PROVIDER===$s['provider'])))return self::error('secret_managed','کلید برای این سرویس قابل ذخیره نیست.');
  if($key!==''&&$s['provider']==='melipayamak'&&(!strpos($key,':')||substr($key,-1)===':'))return self::field_error('secret');
  // A changed provider must be explicitly enabled again after testing.
  if($s['provider']!==$old['provider'])$s['sms_otp']=0;
  if($s['default_method']==='sms_otp'&&!$s['sms_otp'])$s['default_method']=$s['password']?'password':($s['email_otp']?'email_otp':'password');
  if(!$s['password']&&!$s['email_otp']&&!$s['sms_otp'])return self::error('no_method','پیش از تغییر سرویس، یک روش ورود دیگر فعال کنید.');
  $check=self::validate($old,$s,$p,$key!=='');if(is_wp_error($check))return $check;
  $prev=get_option('loginova_secret',null);
  if($key!==''&&!Settings::save_secret($key,$s['provider']))return self::error('secret_storage','ذخیره امن کلید انجام نشد.',500);
  $result=self::persist($s);
  if(is_wp_error($result)&&$key!==''){if($prev===null)delete_option('loginova_secret');else update_option('loginova_secret',$prev,false);}
  if(!is_wp_error($result)){delete_option('loginova_admin_sms_test');$result=self::state();}
  return $result;
 });}
 private static function sms_clear($p){return self::mutate($p,static function($s)use($p){
  if(($p['confirm']??false)!==true)return self::error('confirm','حذف کلید را تأیید کنید.');
  if(defined('LOGINOVA_SMS_KEY')&&defined('LOGINOVA_SMS_PROVIDER')&&LOGINOVA_SMS_PROVIDER===$s['provider'])return self::error('secret_managed','کلید در wp-config.php مدیریت می‌شود.');
  if(!$s['password']&&!$s['email_otp'])return self::error('no_method','ابتدا یک روش ورود دیگر فعال کنید.');
  $s['sms_otp']=0;if($s['default_method']==='sms_otp')$s['default_method']=$s['password']?'password':'email_otp';
  $r=self::persist($s);if(is_wp_error($r))return $r;
  delete_option('loginova_secret');delete_option('loginova_secret_provider');delete_option('loginova_admin_sms_test');if(get_option('loginova_secret',null)!==null&&get_option('loginova_secret','')!=='')return self::error('secret_delete','ورود پیامکی غیرفعال شد، اما حذف کلید ذخیره‌شده انجام نشد.',500);return self::state();
 });}
 private static function sms_test($p){
  if(($p['confirm']??false)!==true)return self::error('confirm','هزینه ارسال پیامک آزمایشی را تأیید کنید.');
  $s=Settings::get();$target=is_string($p['mobile']??null)?Auth::mobile($p['mobile']):'';
  if(!Frontend::can_render()||!$target||!Settings::secret($s['provider']))return self::error('sms_not_ready','شماره، HTTPS و تنظیمات پیامک را بررسی کنید.');
  if(!Database::rate('admin-test:'.get_current_user_id(),5,3600)||!Database::rate('send-global:mobile',$s['daily'],DAY_IN_SECONDS))return self::error('rate','محدودیت ارسال آزمایشی.',429);
  $rev=self::sms_rev($s);$code=(string)random_int(100000,999999);$ok=SmsDispatcher::send($target,$code,SmsTemplateManager::render($s['messages']['login']['body'],$code,false,'mobile',$target));
  update_option('loginova_admin_sms_test',['revision'=>$rev,'accepted'=>(bool)$ok,'at'=>time()],false);
  if(!$ok)return self::error('sms_failed','سرویس ارسال را تأیید نکرد. تنظیمات یا وضعیت سرویس را بررسی کنید.',502);
  return ['accepted'=>true,'message'=>'سرویس درخواست را پذیرفت. رسیدن پیامک را روی گوشی بررسی کنید.','status'=>self::status(Settings::get())];
 }
 private static function email_test($p){
  $email=$p['email']??'';if(($p['confirm']??false)!==true||!is_string($email)||!is_email($email)||strlen($email)>254)return self::field_error('email');
  if(!Frontend::can_render())return self::error('https','برای تست ایمیل HTTPS لازم است.',403);
  if(!Database::rate('admin-email-test:'.get_current_user_id(),5,3600)||!Database::rate('admin-email-global',30,3600))return self::error('rate','محدودیت ارسال آزمایشی.',429);
  $s=Settings::get();$code=(string)random_int(100000,999999);$body=SmsTemplateManager::render($s['messages']['login']['body'],$code,false,'email',$email);
  $ok=wp_mail($email,'[آزمایشی] '.SmsTemplateManager::render($s['email_subject'],$code),$body."\nاین پیام آزمایشی است و کد آن برای ورود معتبر نیست.");
  if(!$ok)return self::error('email_failed','وردپرس ارسال ایمیل را تأیید نکرد.',502);
  return ['accepted'=>true,'message'=>'وردپرس درخواست ارسال ایمیل را پذیرفت؛ صندوق دریافت و هرزنامه را بررسی کنید.'];
 }
 private static function dashboard(){
  global $wpdb;$t=Database::table('logs');$since=time()-30*DAY_IN_SECONDS;
  $counts=['login_ok'=>0,'login_failed'=>0,'register_ok'=>0,'otp_send_ok'=>0,'sms_failed'=>0];$rows=$wpdb->get_results($wpdb->prepare("SELECT event,result,COUNT(*) total FROM $t WHERE created>=%d GROUP BY event,result",$since),ARRAY_A);
  foreach((array)$rows as $r){$k=$r['event'].'_'.$r['result'];if(isset($counts[$k]))$counts[$k]=(int)$r['total'];}
  $days=[];$now=new \DateTimeImmutable('today',wp_timezone());
  for($i=6;$i>=0;$i--){$day=$now->modify('-'.$i.' days');$start=$day->getTimestamp();$end=$day->modify('+1 day')->getTimestamp();$total=(int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $t WHERE created>=%d AND created<%d AND event='login' AND result='ok'",$start,$end));$days[]=['date'=>$day->format('Y-m-d'),'count'=>$total];}
  $methods=['password'=>0,'email'=>0,'mobile'=>0,'other'=>0];$rows=$wpdb->get_results($wpdb->prepare("SELECT provider,COUNT(*) total FROM $t WHERE event='login' AND result='ok' AND created>=%d GROUP BY provider",$since),ARRAY_A);foreach((array)$rows as $r){$k=isset($methods[$r['provider']])?$r['provider']:'other';$methods[$k]+=(int)$r['total'];}
  $recent=self::reports(['limit'=>5]);if(is_wp_error($recent))return $recent;
  return ['counts'=>$counts,'period_days'=>30,'days'=>$days,'methods'=>$methods,'recent'=>$recent['items'],'status'=>self::status(Settings::get())];
 }
 private static function pagination($p,$max=100){return [max(1,min(1000,absint(is_scalar($p['page']??null)?$p['page']:1))),max(1,min($max,absint(is_scalar($p['limit']??null)?$p['limit']:25)))];}
 private static function report_filters($p){
  $filters=[];foreach(['event','result','provider','from','to'] as $k){$v=$p[$k]??'';if(!is_string($v)||strlen($v)>40)return self::field_error($k);$filters[$k]=$v;}
  foreach(['event','result','provider'] as $k)if($filters[$k]!==''&&sanitize_key($filters[$k])!==$filters[$k])return self::field_error($k);
  foreach(['from','to'] as $k){$v=$filters[$k];if($v==='')continue;$dt=\DateTimeImmutable::createFromFormat('!Y-m-d',$v,wp_timezone());if(!$dt||$dt->format('Y-m-d')!==$v)return self::field_error($k);}
  if($filters['from']&&$filters['to']&&$filters['from']>$filters['to'])return self::field_error('to');
  return $filters;
 }
 private static function reports($p){
  $q=self::report_filters($p);if(is_wp_error($q))return $q;[$page,$limit]=self::pagination($p);
  global $wpdb;$t=Database::table('logs');$where=['1=1'];$args=[];
  foreach(['event','result','provider'] as $key)if($q[$key]!==''){$where[]="$key=%s";$args[]=$q[$key];}
  foreach(['from'=>'>=','to'=>'<'] as $key=>$op)if($q[$key]!==''){$dt=\DateTimeImmutable::createFromFormat('!Y-m-d',$q[$key],wp_timezone());if($key==='to')$dt=$dt->modify('+1 day');$where[]="created$op%d";$args[]=$dt->getTimestamp();}
  $args[]=$limit+1;$args[]=($page-1)*$limit;$rows=$wpdb->get_results($wpdb->prepare("SELECT event,result,provider,created FROM $t WHERE ".implode(' AND ',$where)." ORDER BY id DESC LIMIT %d OFFSET %d",$args),ARRAY_A);
  if(!is_array($rows))return self::error('database','خواندن گزارش انجام نشد.',500);
  $more=count($rows)>$limit;$rows=array_slice($rows,0,$limit);foreach($rows as &$r)$r['created']=(int)$r['created'];unset($r);
  return ['items'=>$rows,'page'=>$page,'limit'=>$limit,'has_more'=>$more,'filters'=>$q];
 }
 private static function users($p){
  if(!current_user_can('list_users'))return self::error('forbidden','دسترسی مشاهده کاربران مجاز نیست.',403);
  [$page,$limit]=self::pagination($p,100);$role=$p['role']??'';$search=$p['search']??'';$verified=$p['verified']??'all';
  if(!is_string($role)||($role!==''&&!get_role($role)))return self::field_error('role');
  if(!is_string($search)||strlen($search)>200)return self::field_error('search');
  if(!in_array($verified,['all','yes','no'],true))return self::field_error('verified');
  $search=trim(sanitize_text_field($search));$mobile=Auth::mobile($search);$args=['number'=>$limit,'paged'=>$page,'orderby'=>'ID','order'=>'DESC','count_total'=>true,'blog_id'=>get_current_blog_id()];if($role)$args['role']=$role;
  if($mobile){$uid=Database::mobile_user($mobile);if(!$uid)return ['items'=>[],'page'=>$page,'limit'=>$limit,'total'=>0,'has_more'=>false];$args['include']=[$uid];}
  elseif($search!==''){$args['search']='*'.str_replace('*','',$search).'*';$args['search_columns']=['user_login','user_email','display_name'];}
  $query=new \WP_User_Query();
  $hook=static function($q)use($query,$verified){if($q!==$query||$verified==='all')return;global $wpdb;$table=Database::table('identity');$q->query_where.=' AND '.($verified==='no'?'NOT ':'')."EXISTS (SELECT 1 FROM $table ln_verified WHERE ln_verified.user_id={$wpdb->users}.ID)";};
  add_action('pre_user_query',$hook);try{$query->prepare_query($args);$query->query();}finally{remove_action('pre_user_query',$hook);}
  $items=[];foreach((array)$query->get_results() as $u)$items[]=['id'=>(int)$u->ID,'name'=>$u->display_name,'username'=>$u->user_login,'email'=>$u->user_email,'mobile'=>Frontend::verified_mobile($u->ID),'billing'=>(string)get_user_meta($u->ID,'billing_phone',true),'roles'=>array_values($u->roles),'registered'=>$u->user_registered];
  $total=(int)$query->get_total();return ['items'=>$items,'page'=>$page,'limit'=>$limit,'total'=>$total,'has_more'=>$page*$limit<$total];
 }
 private static function content($p){
  [$page,$limit]=self::pagination($p,50);$kind=$p['kind']??'pages';$search=$p['search']??'';$ids=$p['ids']??[];
  if(!is_string($search)||strlen($search)>200||!in_array($kind,['pages','content','terms'],true)||!is_array($ids)||count($ids)>1000)return self::field_error('search');
  foreach($ids as $id)if(!self::integer($id))return self::field_error('ids');
  $search=sanitize_text_field($search);$items=[];
  if($kind==='terms'){$tax=['category'];if(taxonomy_exists('product_cat'))$tax[]='product_cat';$args=['taxonomy'=>$tax,'hide_empty'=>false,'number'=>$limit+1,'offset'=>($page-1)*$limit,'search'=>$search];if($ids)$args['include']=array_map('intval',$ids);$rows=get_terms($args);if(is_wp_error($rows))return self::error('terms','خواندن دسته‌ها انجام نشد.',500);$more=count($rows)>$limit;foreach(array_slice($rows,0,$limit) as $r)$items[]=['id'=>(int)$r->term_id,'label'=>$r->name,'type'=>$r->taxonomy];}
  else{$types=$kind==='pages'?['page']:['page','post','product'];$args=['post_type'=>$types,'post_status'=>'publish','posts_per_page'=>$limit+1,'offset'=>($page-1)*$limit,'no_found_rows'=>true,'s'=>$search,'orderby'=>'title','order'=>'ASC','ignore_sticky_posts'=>true];if($ids)$args['post__in']=array_map('intval',$ids);$q=new \WP_Query($args);$more=count($q->posts)>$limit;foreach(array_slice($q->posts,0,$limit) as $r)$items[]=['id'=>(int)$r->ID,'label'=>$r->post_title,'type'=>$r->post_type];}
  return ['items'=>$items,'page'=>$page,'limit'=>$limit,'has_more'=>$more];
 }
 private static function page_create($p){return self::mutate($p,static function($s){
  if(!current_user_can('publish_pages'))return self::error('forbidden','اجازه ساخت برگه ندارید.',403);
  if(Frontend::page())return self::state();$id=wp_insert_post(['post_title'=>'ورود به حساب کاربری','post_content'=>'[loginova_auth]','post_status'=>'publish','post_type'=>'page'],true);if(is_wp_error($id)||!$id)return self::error('page_failed','ساخت برگه انجام نشد.',500);$s['page_id']=$id;return self::persist($s);
 });}
 private static function import_candidate($input){
  if(!is_array($input))return self::field_error('settings');
  // Never import a credential. Settings schema is a strict whitelist.
  $v=self::candidate(Settings::defaults(),$input);if(is_wp_error($v))return $v;$warnings=[];
  if($v['sms_otp']&&!Settings::secret($v['provider'])){$v['sms_otp']=0;$warnings[]='ورود پیامکی به دلیل نبود کلید سرویس غیرفعال شد.';}
  if(!$v['password']&&!$v['email_otp']&&!$v['sms_otp']){$v['password']=1;$warnings[]='برای جلوگیری از قطع ورود، رمز عبور فعال ماند.';}
  if(empty($v[$v['default_method']]))$v['default_method']=$v['password']?'password':($v['email_otp']?'email_otp':'sms_otp');
  if(!$v['password'])$v['replace_admin']=0;
  $check=self::validate(Settings::get(),$v,['confirm_risk'=>true]);if(is_wp_error($check))return $check;
  return ['settings'=>Settings::sanitize($v),'warnings'=>$warnings];
 }
 private static function import_preview($p){
  $json=$p['json']??null;if(!is_string($json)||strlen($json)>200000)return self::field_error('json');
  $v=json_decode($json,true,32);if(!is_array($v)||($v['version']??null)!==1)return self::error('import_format','فایل تنظیمات نسخه ۱ معتبر نیست.');
  $r=self::import_candidate($v['settings']??null);if(is_wp_error($r))return $r;$s=Settings::get();$token=bin2hex(random_bytes(24));
  $data=['token'=>$token,'revision'=>self::rev($s),'settings'=>$r['settings'],'warnings'=>$r['warnings']];if(!set_transient('loginova_admin_import_'.get_current_user_id(),$data,600))return self::error('storage','ذخیره پیش‌نمایش موقت انجام نشد.',500);
  return ['token'=>$token,'revision'=>$data['revision'],'changed'=>array_values(array_keys(array_filter($r['settings'],static function($value,$key)use($s){return $value!==($s[$key]??null);},ARRAY_FILTER_USE_BOTH))),'warnings'=>$r['warnings'],'expires_in'=>600];
 }
 private static function import_apply($p){return self::mutate($p,static function($s)use($p){
  $key='loginova_admin_import_'.get_current_user_id();$r=get_transient($key);
  if(($p['confirm']??false)!==true||!is_array($r)||!is_string($p['token']??null)||!hash_equals($r['token'],$p['token'])||!hash_equals($r['revision'],self::rev($s)))return self::error('import_expired','پیش‌نمایش منقضی یا نامعتبر است؛ دوباره بررسی کنید.',409);
  $check=self::validate($s,$r['settings'],$p);if(is_wp_error($check))return $check;update_option('loginova_backup',$s,false);$result=self::persist($r['settings']);if(!is_wp_error($result))delete_transient($key);return $result;
 });}
 private static function restore($p){return self::mutate($p,static function($s)use($p){
  if(($p['confirm']??false)!==true)return self::error('confirm','بازگردانی را تأیید کنید.');$backup=get_option('loginova_backup',null);$r=self::import_candidate($backup);if(is_wp_error($r))return $r;
  $check=self::validate($s,$r['settings'],$p);if(is_wp_error($check))return $check;$out=self::persist($r['settings']);if(!is_wp_error($out))$out['warnings']=$r['warnings'];return $out;
 });}
}
