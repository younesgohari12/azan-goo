<?php
namespace Loginova;
if (!defined('ABSPATH')) exit;
final class Auth {
 const COOKIE='loginova_browser';
 const RESET_COOKIE='loginova_reset_link';
 public static function boot(){foreach(['init','password','send','verify','recover','link_reset','mfa_start','mfa_verify'] as $m){add_action('wp_ajax_nopriv_loginova_'.$m,[self::class,$m]);add_action('wp_ajax_loginova_'.$m,[self::class,$m]);}add_action('deleted_user',static function($uid){global $wpdb;$wpdb->delete(Database::table('identity'),['user_id'=>$uid],['%d']);});}
 public static function post($key,$raw=false){$v=$_POST[$key]??'';if(!is_string($v))return ''; $v=wp_unslash($v);return $raw?$v:sanitize_text_field($v);}
 public static function digits($v){return strtr($v,array_combine(preg_split('//u','۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',-1,PREG_SPLIT_NO_EMPTY),str_split('01234567890123456789')));}
 public static function mobile($v){$v=preg_replace('/[\s-]+/u','',self::digits(trim($v)));return preg_match('/^(?:\+98|0098|98|0)?(9[0-9]{9})$/D',$v,$m)?'0'.$m[1]:'';}
 private static function browser(){ $v=$_COOKIE[self::COOKIE]??'';return is_string($v)&&preg_match('/^[a-f0-9]{64}$/D',$v)?$v:'';}
 private static function ip(){return (string)($_SERVER['REMOTE_ADDR']??'unknown');}
 private static function fail($key='error',$status=400){if($status===429)Database::log('blocked','failed');wp_send_json_error(['message'=>Settings::text($key)],$status);}
 public static function init(){nocache_headers();if(!is_ssl()&&!(defined('LOGINOVA_ALLOW_INSECURE_DEV')&&LOGINOVA_ALLOW_INSECURE_DEV))self::fail('unavailable',403);if(!Database::rate('init:'.self::ip(),120,3600))self::fail('limit',429);$b=self::browser();if(!$b){$b=bin2hex(random_bytes(32));setcookie(self::COOKIE,$b,['expires'=>0,'path'=>'/','secure'=>is_ssl(),'httponly'=>true,'samesite'=>'Strict']);}wp_send_json_success(['token'=>Database::hash('csrf:'.$b),'nonce'=>wp_create_nonce('loginova_auth')]);}
 private static function guard($authenticated=false){nocache_headers();if(!is_ssl()&&!(defined('LOGINOVA_ALLOW_INSECURE_DEV')&&LOGINOVA_ALLOW_INSECURE_DEV))self::fail('unavailable',403);if(($_SERVER['REQUEST_METHOD']??'')!=='POST'||is_user_logged_in()!==$authenticated)self::fail('error',403);$b=self::browser();if(!$b||!hash_equals(Database::hash('csrf:'.$b),self::post('token'))||!wp_verify_nonce(self::post('nonce'),'loginova_auth'))self::fail('error',403);return Database::hash('browser:'.$b);}
 private static function permitted($user,$method){if(!$user||!($user instanceof \WP_User))return false;if($method!=='password'){if(is_super_admin($user->ID)||array_diff($user->roles,['subscriber','customer'])||!$user->roles||user_can($user,'edit_posts')||user_can($user,'manage_options')||user_can($user,'promote_users')||user_can($user,'install_plugins')||user_can($user,'manage_woocommerce'))return false;}return (bool)apply_filters('loginova_allow_auth',true,$user,$method);}
 private static function lookup($type,$target){if($type==='email')return get_user_by('email',$target);$id=Database::mobile_user($target);return $id?get_user_by('id',$id):false;}
 private static function finish($user,$kind,$method){wp_set_current_user($user->ID);Database::log($kind,'ok',$method);do_action('loginova_authenticated',$user,$method,$kind);wp_send_json_success(['message'=>Settings::text($kind==='register'?'register_success':'success'),'redirect'=>Settings::destination($kind,self::post('redirect'),$user)]);}
 public static function password(){self::guard();$s=Settings::get();if(!$s['password'])self::fail();$id=self::post('identifier');$password=self::post('password',true);if(!$id||!$password||strlen($id)>254||strlen($password)>4096)self::fail();$mobile=self::mobile($id);$identifier_type=$mobile?'mobile':(is_email($id)?'email':'username');if(empty($s['password_identifiers'][$identifier_type]))self::fail();$canonical=$mobile?:strtolower($id);if(!Database::rate('pw-ip:'.self::ip(),25,900)||!Database::rate('pw-id:'.$canonical,8,900))self::fail('limit',429);if($mobile){$u=self::lookup('mobile',$mobile);if(!$u){Database::log('login','failed');self::fail();}$id=$u->user_login;} // WP standard authentication chain, including other plugins.
 $pre=get_user_by('login',$id);if(!$pre&&is_email($id))$pre=get_user_by('email',$id);if($pre&&!self::permitted($pre,'password'))self::fail();
 $user=wp_signon(['user_login'=>$id,'user_password'=>$password,'remember'=>$s['remember']&&self::post('remember')==='1'],is_ssl());if(is_wp_error($user)){Database::log('login','failed');self::fail();}self::finish($user,'login','password');}
 // Optional password + verified delivery challenge. This is not a site-wide mandatory MFA policy.
 private static function mfa_target($user,$type,$s){
  if(!self::permitted($user,'mfa'))return '';
  $method=$type==='mobile'?'sms_otp':($type==='email'?'email_otp':'');
  if(!in_array($method,Frontend::mfa_channels($s),true))return '';
  if($type==='mobile'){
   $mobile=Frontend::verified_mobile($user->ID);
   return $mobile&&Database::mobile_user($mobile)===$user->ID?$mobile:'';
  }
  $email=strtolower($user->user_email);return is_email($email)?$email:'';
 }
 private static function mfa_signature($payload,$browser,$user,$target){
  return Database::hash('mfa-ticket:v1:'.$payload.':'.$browser.':'.$user->user_pass.':'.$target);
 }
 private static function mfa_mask($type,$target){
  if($type==='mobile')return substr($target,0,3).'••••'.substr($target,-4);
  $parts=explode('@',$target,2);return substr($parts[0],0,1).'•••@'.$parts[1];
 }
 public static function mfa_start(){
  global $wpdb;$browser=self::guard();$s=Settings::get();
  if(!in_array('mfa',Frontend::login_methods($s),true))self::fail('unavailable',403);
  $id=self::post('identifier');$password=self::post('password',true);
  if(!$id||!$password||strlen($id)>254||strlen($password)>4096)self::fail();
  $mobile=self::mobile($id);$identifier_type=$mobile?'mobile':(is_email($id)?'email':'username');
  if(empty($s['password_identifiers'][$identifier_type]))self::fail();
  $canonical=$mobile?:strtolower($id);
  if(!Database::rate('pw-ip:'.self::ip(),25,900)||!Database::rate('pw-id:'.$canonical,8,900))self::fail('limit',429);
  if($mobile){$u=self::lookup('mobile',$mobile);if(!$u)self::fail();$id=$u->user_login;}
  // Use the standard authentication filters without wp_signon (which issues the auth cookie).
  $user=wp_authenticate($id,$password);unset($password,$_POST['password']);
  if(!self::permitted($user,'mfa')||!self::permitted($user,'password')){Database::log('mfa_password','failed');self::fail();}
  // Core may rehash a legacy password during authentication.
  clean_user_cache($user->ID);$user=get_user_by('id',$user->ID);
  $type='mobile';$target=self::mfa_target($user,$type,$s);
  if(!$target){$type='email';$target=self::mfa_target($user,$type,$s);}
  if(!$target)self::fail('unavailable',403);
  $common=$type.':'.$target;
  if(!Database::rate('send-ip:'.self::ip(),12,3600)||!Database::rate('send-target:'.$common,5,3600)||!Database::rate('send-global:'.$type,$type==='mobile'?$s['daily']:500,DAY_IN_SECONDS))self::fail('limit',429);
  if(!Database::lock('send:'.$common))self::fail('limit',429);
  $table=Database::table('otp');$challenge=bin2hex(random_bytes(24));$code=(string)random_int(100000,999999);$expires=time()+$s['ttl'];
  $target_hash=self::challenge_hash($type,$target,'mfa',$user->ID);$allowed=false;$inserted=false;
  try{
   if(Database::cooldown($common,$s['cooldown'])){
    $allowed=true;
    $wpdb->query($wpdb->prepare("UPDATE $table SET used=1 WHERE target=%s AND browser=%s AND used=0",$target_hash,$browser));
    $inserted=$wpdb->insert($table,['id'=>$challenge,'target'=>$target_hash,'browser'=>$browser,'digest'=>Database::hash('otp:'.$challenge.':'.$code),'expires'=>$expires,'attempts'=>$s['attempts'],'used'=>0],['%s','%s','%s','%s','%d','%d','%d'])===1;
   }
  }finally{Database::unlock('send:'.$common);}
  if(!$allowed)self::fail('limit',429);if(!$inserted)self::fail('unavailable',503);
  // Never send to a destination supplied by the request; use the account's verified identity.
  try{
   $message=SmsTemplateManager::render($s['messages']['login']['body'],$code,$user,$type,$target);
   $sent=$type==='email'?wp_mail($target,SmsTemplateManager::render($s['email_subject'],$code,$user,$type,$target),$message):SmsDispatcher::send($target,$code,$message,'login');
  }catch(\Throwable $e){$sent=false;}
  if(!$sent){$wpdb->update($table,['used'=>1],['id'=>$challenge]);Database::log('mfa_send','failed',$type);self::fail('unavailable',503);}
  Database::log('mfa_send','ok',$type);
  $payload=base64_encode(wp_json_encode(['v'=>1,'uid'=>$user->ID,'type'=>$type,'id'=>$challenge,'expires'=>$expires]));
  // The ticket carries only the account ID and random challenge, signed against the current
  // password hash, browser, verified target, and expiry. It carries no password or OTP.
  wp_send_json_success(['ticket'=>$payload.'.'.self::mfa_signature($payload,$browser,$user,$target),'target'=>self::mfa_mask($type,$target),'message'=>Settings::text('sent')]);
 }
 public static function mfa_verify(){
  global $wpdb;$browser=self::guard();$s=Settings::get();
  if(!in_array('mfa',Frontend::login_methods($s),true))self::fail('unavailable',403);
  $ticket=self::post('ticket');$code=self::digits(self::post('code'));
  if(strlen($ticket)>1024||!preg_match('/^[0-9]{6}$/D',$code))self::fail();
  if(!Database::rate('verify-ip:'.self::ip(),40,900))self::fail('limit',429);
  $parts=explode('.',$ticket,2);if(count($parts)!==2)self::fail();
  $decoded=base64_decode($parts[0],true);$data=$decoded===false?null:json_decode($decoded,true);
  if(!is_array($data)||($data['v']??null)!==1||!is_int($data['uid']??null)||$data['uid']<=0||!is_int($data['expires']??null)||$data['expires']<time()||$data['expires']>time()+600||!in_array($data['type']??null,['email','mobile'],true)||!is_string($data['id']??null)||!preg_match('/^[a-f0-9]{48}$/D',$data['id']))self::fail();
  $user=get_user_by('id',$data['uid']);$type=$data['type'];
  $target=self::mfa_target($user,$type,$s);
  if(!$target||!self::permitted($user,'password')||!hash_equals(self::mfa_signature($parts[0],$browser,$user,$target),$parts[1]))self::fail();
  if(!Database::rate('verify-target:'.$type.':'.$target,15,900))self::fail('limit',429);
  $id=$data['id'];$h=self::challenge_hash($type,$target,'mfa',$user->ID);$digest=Database::hash('otp:'.$id.':'.$code);$now=time();$table=Database::table('otp');
  $used=$wpdb->query($wpdb->prepare("UPDATE $table SET used=1 WHERE id=%s AND target=%s AND browser=%s AND digest=%s AND expires>=%d AND attempts>0 AND used=0",$id,$h,$browser,$digest,$now));
  if($used!==1){
   $wpdb->query($wpdb->prepare("UPDATE $table SET attempts=attempts-1 WHERE id=%s AND target=%s AND browser=%s AND expires>=%d AND attempts>0 AND used=0",$id,$h,$browser,$now));
   Database::log('mfa_verify','failed',$type);self::fail();
  }
  // Recheck identity and policy after consuming the OTP; reject a changed account/password.
  clean_user_cache($user->ID);$user=get_user_by('id',$data['uid']);$s=Settings::get();
  $fresh=self::mfa_target($user,$type,$s);
  if(!$fresh||!self::permitted($user,'password')||!hash_equals(self::mfa_signature($parts[0],$browser,$user,$fresh),$parts[1]))self::fail();
  $allowed=apply_filters('loginova_otp_authorize',$user,$type);
  if(is_wp_error($allowed)||!($allowed instanceof \WP_User)||$allowed->ID!==$user->ID)self::fail();
  wp_set_auth_cookie($user->ID,$s['remember']&&self::post('remember')==='1',is_ssl());
  do_action('wp_login',$user->user_login,$user);self::finish($user,'login','mfa');
 }
 private static function target(){
  $s=Settings::get();$type=self::post('type');$kind=self::post('kind');$m=$type==='email'?'email_otp':($type==='mobile'?'sms_otp':'');
  if(!$m||!in_array($kind,['login','register','reset','mobile_change'],true))self::fail();
  if($kind==='register'){$allowed=Frontend::registration_methods($s);if(!in_array($m,$allowed,true))self::fail('unavailable',403);}
  elseif($kind==='reset'){if(!in_array($m,Frontend::reset_methods($s),true))self::fail();}
  elseif($kind==='mobile_change'){if($type!=='mobile'||!is_user_logged_in()||!self::permitted(wp_get_current_user(),'mobile')||!in_array('sms_otp',Frontend::methods($s),true))self::fail('error',403);}
  elseif(!in_array($m,Frontend::methods($s),true))self::fail();
  if($type==='email'){$target=strtolower(self::post('target'));if(!is_email($target)||strlen($target)>254)self::fail('invalid');}
  else{$target=self::mobile(self::post('target'));if(!$target)self::fail('invalid');}
  return [$type,$target,$kind];
 }
 // Use core's emailed reset link, not a new token mechanism. Uniform result and bounded sends.
 public static function recover(){
  self::guard();$s=Settings::get();if(!in_array('email_link',Frontend::reset_methods($s),true))self::fail('unavailable',403);
  $id=trim(self::post('identifier'));if($id===''||strlen($id)>254)self::fail('invalid');
  $mobile=self::mobile($id);$u=$mobile?self::lookup('mobile',$mobile):(strpos($id,'@')!==false?get_user_by('email',$id):get_user_by('login',$id));
  if(!$u&&strpos($id,'@')!==false)$u=get_user_by('login',$id);
  $bucket=$u?'user:'.$u->ID:'id:'.strtolower($id);
  if(!Database::rate('recover-ip:'.self::ip(),10,3600)||!Database::rate('recover-target:'.$bucket,3,3600)||!Database::rate('recover-global',500,DAY_IN_SECONDS))self::fail('limit',429);
  if($u&&is_email($u->user_email)){try{$r=retrieve_password($u->user_email);Database::log('recovery_email',is_wp_error($r)||$r!==true?'failed':'ok','email');}catch(\Throwable $e){Database::log('recovery_email','failed','email');}}
  wp_send_json_success(['message'=>Settings::text('recovery_link_sent')]);
 }
 // WordPress owns key generation, hashing, expiry and invalidation; no token is exposed to JS.
 public static function email_link_user($login,$key){
  if(!is_string($login)||!is_string($key)||$login===''||strlen($login)>256||!preg_match('/^[a-zA-Z0-9]{1,128}$/D',$key))return false;
  $user=check_password_reset_key($key,$login);
  return self::permitted($user,'email')?$user:false;
 }
 public static function store_email_link($login,$key){
  if(!self::email_link_user($login,$key))return false;
  $payload=base64_encode(wp_json_encode(['login'=>$login,'key'=>$key,'expires'=>time()+600]));$v=$payload.'.'.Database::hash('reset-link:'.$payload);
  return setcookie(self::RESET_COOKIE,$v,['expires'=>time()+600,'path'=>'/','secure'=>is_ssl(),'httponly'=>true,'samesite'=>'Lax']);
 }
 private static function email_link_cookie(){
  $raw=$_COOKIE[self::RESET_COOKIE]??'';if(!is_string($raw)||strlen($raw)>1024)return [];
  $parts=explode('.',$raw,2);if(count($parts)!==2||!hash_equals(Database::hash('reset-link:'.$parts[0]),$parts[1]))return [];
  $decoded=base64_decode($parts[0],true);if($decoded===false)return [];
  $data=json_decode($decoded,true);
  return is_array($data)&&is_int($data['expires']??null)&&$data['expires']>=time()&&$data['expires']<=time()+600&&is_string($data['login']??null)&&is_string($data['key']??null)?$data:[];
 }
 public static function email_link_cookie_user(){
  $v=self::email_link_cookie();return $v?self::email_link_user($v['login'],$v['key']):false;
 }
 private static function reset_validation($user,$password){
  if(strlen($password)<12||strlen($password)>4096)self::fail('error');
  $errors=new \WP_Error();
  // Preserve password policy callbacks used by WordPress and installed plugins.
  $_POST['pass1']=$password;$_POST['pass2']=$password;
  do_action('validate_password_reset',$errors,$user);
  unset($_POST['pass1'],$_POST['pass2']);
  if($errors->has_errors())self::fail('error');
 }
 private static function reset_result($user){
  Database::log('reset','ok','link');
  $s=Settings::get();$data=['message'=>Settings::text('reset_success'),'reset_complete'=>true];
  if(!empty($s['reset_redirect']))$data['redirect']=Settings::destination('reset','',$user);
  wp_send_json_success($data);
 }
 public static function link_reset(){
  self::guard();if(empty(Settings::get()['replace_reset']))self::fail('unavailable',403);
  if(!Database::rate('reset-link-ip:'.self::ip(),20,900))self::fail('limit',429);
  $v=self::email_link_cookie();$user=$v?self::email_link_user($v['login'],$v['key']):false;
  if(!$user)self::fail('reset_link_expired',403);
  if(!Database::rate('reset-link-user:'.$user->ID,10,900))self::fail('limit',429);
  $pw=self::post('new_password',true);$confirm=self::post('confirm_password',true);
  if(!hash_equals($pw,$confirm))self::fail();self::reset_validation($user,$pw);
  if(!Database::lock('reset:'.$user->ID))self::fail('limit',429);
  $uid=$user->ID;$changed=false;
  try{
   clean_user_cache($uid);$user=self::email_link_user($v['login'],$v['key']);if($user&&$user->ID===$uid){reset_password($user,$pw);\WP_Session_Tokens::get_instance($uid)->destroy_all();$changed=true;}
  }finally{Database::unlock('reset:'.$uid);}
  if(!$changed)self::fail('reset_link_expired',403);
  setcookie(self::RESET_COOKIE,'',['expires'=>time()-3600,'path'=>'/','secure'=>is_ssl(),'httponly'=>true,'samesite'=>'Lax']);
  self::reset_result($user);
 }
 private static function legacy_conflict($mobile){global $wpdb;$variants=[$mobile,substr($mobile,1),'98'.substr($mobile,1),'+98'.substr($mobile,1),'0098'.substr($mobile,1)];return (bool)$wpdb->get_var($wpdb->prepare("SELECT user_id FROM {$wpdb->usermeta} WHERE meta_key IN ('billing_phone','_loginova_pending_mobile') AND meta_value IN (%s,%s,%s,%s,%s) LIMIT 1",$variants));}
 private static function scope($type,$target,$kind){$account=self::lookup($type,$target);if($kind==='mobile_change'){$current=wp_get_current_user();$pw=self::post('current_password',true);$eligible=(!$account||$account->ID===$current->ID)&&strlen($pw)<=4096&&$pw!==''&&wp_check_password($pw,$current->user_pass,$current->ID);return [$eligible,$current->ID,$current];}if($kind==='register')return [!$account&&($type!=='mobile'||!self::legacy_conflict($target)),0,false];return [self::permitted($account,$type),$account?$account->ID:0,$account];}
 private static function challenge_hash($type,$target,$kind,$uid){$u=$uid?get_user_by('id',$uid):false;return Database::hash('v2:'.$type.':'.$target.':'.$kind.':'.$uid.':'.($u?$u->user_pass:'').':'.($kind==='mobile_change'?wp_get_session_token():''));}
 public static function send(){global $wpdb;$browser=self::guard(self::post('kind')==='mobile_change');[$type,$target,$kind]=self::target();$s=Settings::get();$t=Database::table('otp');$common=$type.':'.$target;if(($kind==='mobile_change'&&!Database::rate('change-user:'.get_current_user_id(),5,3600))||!Database::rate('send-ip:'.self::ip(),12,3600)||!Database::rate('send-target:'.$common,5,3600)||!Database::rate('send-global:'.$type,$type==='mobile'?$s['daily']:500,DAY_IN_SECONDS))self::fail('limit',429);
 [$eligible,$uid,$user]=self::scope($type,$target,$kind);$h=self::challenge_hash($type,$target,$kind,$uid);
 // Destination-wide lock and rolling resend delay, before dispatch.
 if(!Database::lock('send:'.$common))self::fail('limit',429);$id=bin2hex(random_bytes(24));$code=(string)random_int(100000,999999);$allowed=false;$inserted=false;try{if(!Database::cooldown($common,$s['cooldown'])){$allowed=false;}else{$allowed=true;$wpdb->query($wpdb->prepare("UPDATE $t SET used=1 WHERE target=%s AND browser=%s AND used=0",$h,$browser));$digest=Database::hash('otp:'.$id.':'.$code);if(!$eligible)$digest=Database::hash('blocked:'.bin2hex(random_bytes(32)));$inserted=$wpdb->insert($t,['id'=>$id,'target'=>$h,'browser'=>$browser,'digest'=>$digest,'expires'=>time()+$s['ttl'],'attempts'=>$s['attempts'],'used'=>0],['%s','%s','%s','%s','%d','%d','%d'])===1;}}finally{Database::unlock('send:'.$common);}if(!$allowed)self::fail('limit',429);if(!$inserted)self::fail('unavailable',503);
 if($eligible){$message=SmsTemplateManager::render($s['messages'][$kind]['body'],$code,$user,$type,$target);$ok=$type==='email'?wp_mail($target,SmsTemplateManager::render($s['email_subject'],$code,$user,$type,$target),$message):SmsDispatcher::send($target,$code,$message,$kind);if(!$ok)$wpdb->update($t,['used'=>1],['id'=>$id]);Database::log('otp_send',$ok?'ok':'failed');}
 // Identical response for missing or ineligible accounts, including send failures.
 wp_send_json_success(['challenge'=>$id,'retry'=>$s['cooldown'],'message'=>Settings::text('sent')]);}
 public static function verify(){global $wpdb;$browser=self::guard(self::post('kind')==='mobile_change');[$type,$target,$kind]=self::target();$s=Settings::get();$id=self::post('challenge');$code=self::digits(self::post('code'));$t=Database::table('otp');if(!preg_match('/^[a-f0-9]{48}$/D',$id)||!preg_match('/^[0-9]{6}$/D',$code))self::fail();if(($kind==='mobile_change'&&!Database::rate('change-verify-user:'.get_current_user_id(),15,900))||!Database::rate('verify-ip:'.self::ip(),40,900)||!Database::rate('verify-target:'.$type.':'.$target,15,900))self::fail('limit',429);[$eligible,$uid,$user]=self::scope($type,$target,$kind);$h=self::challenge_hash($type,$target,$kind,$uid);$digest=Database::hash('otp:'.$id.':'.$code);$now=time();
 if(!$eligible){Database::log('otp_verify','failed');self::fail();}
 $profile=[];$new_password='';
 if($kind==='reset'||($kind==='register'&&Frontend::registration_password_required($s,$type))){$new_password=self::post('new_password',true);$confirm=self::post('confirm_password',true);if(strlen($new_password)<12||strlen($new_password)>4096||!hash_equals($new_password,$confirm))self::fail();}
 if($kind==='register'){foreach($s['fields'] as $k=>$f){if(!$f['enabled'])continue;$v=self::post($k);$len=function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v);$min=(int)($f['min']??0);$max=(int)($f['max']??200);if(($f['required']&&$v==='')||($v!==''&&($len<$min||$len>$max))||($k==='terms'&&$f['required']&&$v!=='1'))self::fail();if($k==='username'){if($v!==''&&(!validate_username($v)||sanitize_user($v,true)!==$v||username_exists($v)))self::fail();if($v!=='')$profile['user_login']=$v;}elseif($k!=='terms')$profile[$k]=$v;}}
 $used=$wpdb->query($wpdb->prepare("UPDATE $t SET used=1 WHERE id=%s AND target=%s AND browser=%s AND digest=%s AND expires>=%d AND attempts>0 AND used=0",$id,$h,$browser,$digest,$now));if($used!==1){$wpdb->query($wpdb->prepare("UPDATE $t SET attempts=attempts-1 WHERE id=%s AND target=%s AND browser=%s AND expires>=%d AND attempts>0 AND used=0",$id,$h,$browser,$now));Database::log('otp_verify','failed');self::fail();}
 if($kind==='mobile_change'){if(!Database::replace_mobile($target,$uid))self::fail();if($s['woo_sync']&&function_exists('WC'))update_user_meta($uid,'billing_phone',$target);delete_user_meta($uid,'_loginova_pending_mobile');Database::log('mobile_change','ok','mobile');wp_send_json_success(['message'=>Settings::text('mobile_change_success'),'reload'=>true]);}if($kind==='reset'){if(!self::permitted($user,$type))self::fail();self::reset_validation($user,$new_password);if(!Database::lock('reset:'.$user->ID))self::fail('limit',429);$changed=false;try{clean_user_cache($uid);if(hash_equals($h,self::challenge_hash($type,$target,$kind,$uid))){$fresh=get_user_by('id',$uid);if(self::permitted($fresh,$type)){reset_password($fresh,$new_password);\WP_Session_Tokens::get_instance($uid)->destroy_all();$changed=true;}}}finally{Database::unlock('reset:'.$uid);}if(!$changed)self::fail();Database::log('reset','ok',$type);$data=['message'=>Settings::text('reset_success'),'reset_complete'=>true];if(!empty($s['reset_redirect']))$data['redirect']=Settings::destination('reset','',$user);wp_send_json_success($data);}if($kind==='register'){if(!Database::lock('register:'.$type.':'.$target))self::fail('limit',429);$user=false;try{if(!self::lookup($type,$target)&&($type!=='mobile'||!self::legacy_conflict($target))){$role=get_role('customer')?'customer':'subscriber';$uid=wp_insert_user(array_merge($profile,['user_login'=>$profile['user_login']??('ln_'.bin2hex(random_bytes(12))),'user_pass'=>$new_password!==''?$new_password:wp_generate_password(32,true,true),'user_email'=>$type==='email'?$target:'','role'=>$role]));if(!is_wp_error($uid)){if($type==='mobile'&&!Database::bind($target,$uid)){require_once ABSPATH.'wp-admin/includes/user.php';wp_delete_user($uid);}else{$user=get_user_by('id',$uid);do_action('loginova_registered',$user,$type);}}}}finally{Database::unlock('register:'.$type.':'.$target);}}else $user=self::lookup($type,$target);
 if(!self::permitted($user,$type))self::fail();$allowed=apply_filters('loginova_otp_authorize',$user,$type);if(is_wp_error($allowed)||!($allowed instanceof \WP_User)||$allowed->ID!==$user->ID)self::fail();wp_set_auth_cookie($user->ID,$s['remember']&&self::post('remember')==='1',is_ssl());do_action('wp_login',$user->user_login,$user);self::finish($user,$kind,$type);}
}
